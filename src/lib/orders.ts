import "server-only";
import { randomInt } from "node:crypto";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { categoryAncestors } from "./categories";
import { arrivalDate, type Region } from "./delivery";
import { addDays, dayOfWeek, kstDate } from "./kst";
import { num } from "./format";
import { policies, shippingRules } from "./policy";
import { activeDealsFor, calculateShipping, unitPrice, type Deal, type FeeLine, type FeeResult, type UnitPrice } from "./pricing";
import { offersByIds, offerSoldOut, optionTextWithCondition, type OfferRow } from "./offers";
import {
  bestCartCoupon, bestProductCoupons, calculateDiscount, couponDiscount, lineAfterCoupons, lineDiscount, restoreCouponsForOrder,
  usableCoupons, useCoupons, type CouponSpec, type DLine, type DResult, type OwnedCoupon,
} from "./coupons";
import { cashBalance, giveBackCash, useCash, earnCashOnce } from "./cash";
import { notify } from "./notifications";
import { refreshProducts } from "./product-summary";
import { methodLabel, orderStatusOf, type PaymentMethod } from "./order-status";
import { recordOrderEvents } from "./events";
import { attributeOrder } from "./ads";
import { onPaid as partnersOnPaid } from "./partners";
import { firstPaid as inviteFirstPaid } from "./invite";

/** 주문서 금액 계산 + 주문 생성 + 모의 결제 (Java CheckoutPricingService, OrderService, OrderProgressService 일부) */

export type Line = { vendorItemId: number; quantity: number };
export type Selection = { auto: boolean; productCoupons: Map<number, number>; cartCouponId: number | null; cashRequested: number };
export const AUTO: Selection = { auto: true, productCoupons: new Map(), cartCouponId: null, cashRequested: 0 };

export type Pricing = {
  lines: Line[];
  offers: Map<number, OfferRow>;
  discounts: DResult;
  shipping: FeeResult;
  productCouponOptions: Map<number, CouponSpec[]>;
  cartCouponOptions: CouponSpec[];
  chosenProductCoupons: Map<number, number>;
  chosenCartCoupon: number | null;
  cashBalance: number;
  plusSavings: Map<number, number>;
  shippingSaved: number;
  unitPrices: Map<number, UnitPrice>;
  owned: OwnedCoupon[];
};

export const listAmount = (p: Pricing) => p.lines.reduce((s, l) => s + p.offers.get(l.vendorItemId)!.listPrice * l.quantity, 0);
export const productAmount = (p: Pricing) => p.discounts.lines.reduce((s, l) => s + l.amount, 0);
/** 실제로 결제수단으로 낼 금액 */
export const payAmount = (p: Pricing) => productAmount(p) - couponDiscount(p.discounts) - p.discounts.cash + p.shipping.totalFee;

async function isBiz(memberId: number, db: Db) {
  return (await db`select grade from member where id = ${memberId}`)[0]?.grade === "BIZ";
}

async function requireAdult(memberId: number, productIds: number[], db: Db) {
  if (productIds.length === 0) return;
  const any = (await db`select exists (select 1 from product where adult and id in ${sql(productIds)}) as a`)[0].a;
  if (!any) return;
  const r = (await db`select adult_verified_at from member where id = ${memberId}`)[0];
  const t = await now();
  if (!r?.adult_verified_at || new Date(r.adult_verified_at).getTime() + 365 * 86_400_000 <= t.getTime()) {
    throw new BusinessError("19세 이상 상품이 있어요. 성인 인증 후 구매할 수 있어요 (마이양팡 > 회원정보 또는 상품 화면)");
  }
}

export async function price(memberId: number, plusMember: boolean, lines: Line[], selection: Selection, db: Db = sql): Promise<Pricing> {
  if (lines.length === 0) throw new BusinessError("주문할 상품이 없어요");
  const offers = await offersByIds(lines.map((l) => l.vendorItemId), db);
  const paths = await categoryAncestors();
  const deals = await activeDealsFor([...offers.keys()], db);
  const unitPrices = new Map<number, UnitPrice>();
  const calcLines: DLine[] = [];
  const plusSavings = new Map<number, number>();
  const biz = await isBiz(memberId, db);
  await requireAdult(memberId, [...offers.values()].map((v) => v.productId), db);
  lines.forEach((l, i) => {
    const vi = offers.get(l.vendorItemId);
    if (!vi || offerSoldOut(vi)) throw new BusinessError("품절된 상품이 있어요. 장바구니를 확인해 주세요");
    const up = unitPrice(vi, deals.get(vi.id), plusMember, biz);
    unitPrices.set(i, up);
    calcLines.push({ index: i, productId: vi.productId, categoryPath: paths.get(vi.categoryId) ?? new Set(), amount: up.unit * l.quantity });
    plusSavings.set(i, up.plusSaving * l.quantity);
  });

  const owned = await usableCoupons(memberId);
  const byId = new Map(owned.map((c) => [c.memberCouponId, c]));
  const productOptions = new Map<number, CouponSpec[]>();
  for (const l of calcLines) {
    productOptions.set(
      l.index,
      owned.filter((c) => c.kind === "PRODUCT" && (c.targetProductId == null || c.targetProductId === l.productId) && (c.targetCategoryId == null || l.categoryPath.has(c.targetCategoryId)) && discountForSafe(c, l.amount) > 0),
    );
  }
  const cartOptions = owned.filter((c) => c.kind === "CART");

  let chosen: Map<number, CouponSpec>;
  let cart: CouponSpec | null;
  if (selection.auto) {
    chosen = bestProductCoupons(calcLines, owned);
    cart = bestCartCoupon(calcLines, chosen, owned);
  } else {
    chosen = new Map();
    for (const [idx, mcId] of selection.productCoupons) if (mcId > 0 && byId.has(mcId)) chosen.set(idx, byId.get(mcId)!);
    cart = selection.cartCouponId == null ? null : (byId.get(selection.cartCouponId) ?? null);
  }

  const balance = await cashBalance(memberId, db);
  const discounts = calculateDiscount(calcLines, chosen, cart, selection.cashRequested, balance);

  // 배송비는 쿠폰 할인 후 금액 기준 (캐시는 결제수단이라 기준에 영향 없음)
  const feeLines: FeeLine[] = lines.map((l, i) => {
    const vi = offers.get(l.vendorItemId)!;
    return {
      deliveryType: vi.deliveryType,
      sellerId: vi.sellerId,
      sellerName: vi.sellerName,
      sellerShippingFee: vi.sellerShippingFee,
      sellerFreeThreshold: vi.sellerFreeThreshold,
      amount: lineAfterCoupons(discounts.lines[i]),
    };
  });
  const rules = await shippingRules();
  const shipping = calculateShipping(feeLines, plusMember, rules);
  const shippingSaved = plusMember ? calculateShipping(feeLines, false, rules).totalFee - shipping.totalFee : 0;

  const chosenIds = new Map<number, number>();
  for (const l of discounts.lines) if (l.productCouponId != null) chosenIds.set(l.index, l.productCouponId);
  return {
    lines,
    offers,
    discounts,
    shipping,
    productCouponOptions: productOptions,
    cartCouponOptions: cartOptions,
    chosenProductCoupons: chosenIds,
    chosenCartCoupon: discounts.cartCouponId,
    cashBalance: balance,
    plusSavings,
    shippingSaved,
    unitPrices,
    owned,
  };
}

function discountForSafe(c: CouponSpec, amount: number) {
  if (amount <= 0 || amount < c.minOrderAmount) return 0;
  let d = c.discountType === "AMOUNT" ? c.value : Math.floor((amount * c.value) / 100);
  if (c.maxDiscount != null) d = Math.min(d, c.maxDiscount);
  return Math.floor(Math.min(d, amount) / 10) * 10;
}

/** 고를 수 있는 방문 설치일: 가장 빠른 설치 가능일부터 일요일 빼고 12일 */
export async function installDates(region: Region): Promise<string[]> {
  let d = arrivalDate("INSTALL", region, await now());
  const out: string[] = [];
  while (out.length < 12) {
    if (dayOfWeek(d) !== 0) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

export const normalizeCustomsCode = (c: string | null | undefined) => (c == null ? null : c.replace(/[\s-]/g, "").toUpperCase());
export const validCustomsCode = (c: string | null | undefined) => c != null && /^P\d{12}$/.test(c);
export const maskCustomsCode = (c: string | null) => (c == null || c.length < 7 ? c : c.slice(0, 3) + "*".repeat(c.length - 7) + c.slice(-4));

export function normalizePhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : phone.trim();
}

const TOKEN_ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newToken = (len = 20) => Array.from({ length: len }, () => TOKEN_ALPHABET[randomInt(TOKEN_ALPHABET.length)]).join("");

export const subscriptionDiscount = (amount: number, percent: number) => (percent <= 0 ? 0 : Math.floor(Math.floor((amount * percent) / 100) / 10) * 10);

export type GiftInfo = { senderName: string; recipientName: string; recipientPhone: string; message: string | null };

export type PlaceOrder = {
  memberId: number;
  plusMember: boolean;
  addressId: number | null;
  requestNote: string | null;
  lines: Line[];
  selection: Selection;
  expectedAmount: number | null;
  gift: GiftInfo | null;
  subscriptionId?: number | null;
  subscriptionDiscountPercent?: number;
  customsCode?: string | null;
  installDate?: string | null;
  affiliateCode?: string | null;
};

/** 특가 수량 확보 (주문 트랜잭션 안). 실패하면 예외 → 주문 전체 롤백 */
async function reserveDeal(db: Db, deal: Deal, memberId: number, quantity: number, productName: string) {
  if (quantity > deal.maxPerOrder) throw new BusinessError(`'${productName}' 특가는 한 번에 ${deal.maxPerOrder}개까지 살 수 있어요`);
  const bought = (
    await db`select coalesce(sum(oi.quantity), 0)::int n from order_item oi join orders o on o.id = oi.order_id
      where oi.deal_id = ${deal.id} and o.member_id = ${memberId} and oi.status not in ('CANCELED', 'PAYMENT_FAILED')`
  )[0].n;
  if (bought + quantity > deal.maxPerMember) throw new BusinessError(`'${productName}' 특가는 1인당 ${deal.maxPerMember}개까지예요`);
  const t = await now();
  const r = await db`update deal set sold = sold + ${quantity} where id = ${deal.id} and sold + ${quantity} <= quantity and starts_at <= ${t} and ends_at > ${t}`;
  if (r.count === 0) throw new BusinessError(`'${productName}' 특가 수량이 모두 팔렸어요. 장바구니에서 일반가로 다시 확인해 주세요`);
}

/** 주문 생성 (입금대기). 쿠폰·캐시를 적용하고 재고를 차감한다 */
export async function placeOrder(cmd: PlaceOrder): Promise<{ id: number; orderNo: string; paidAmount: number }> {
  if (cmd.lines.length === 0) throw new BusinessError("주문할 상품이 없습니다");
  return sql.begin(async (tx) => {
    let address: Record<string, unknown> | null = null;
    if (!cmd.gift) {
      address = (await tx`select * from address where id = ${cmd.addressId ?? -1} and member_id = ${cmd.memberId}`)[0] ?? null;
      if (!address) throw new BusinessError("배송지를 선택해 주세요");
    } else validateGift(cmd.gift);
    const region = (address?.region as Region) ?? "METRO";

    const p = await price(cmd.memberId, cmd.plusMember, cmd.lines, cmd.selection, tx);
    const total = payAmount(p);
    if (cmd.expectedAmount != null && cmd.expectedAmount !== total) {
      throw new BusinessError(`그사이 주문 금액이 ${num(cmd.expectedAmount)}원 → ${num(total)}원으로 바뀌었어요 (특가 소진 등). 주문서를 다시 확인해 주세요`);
    }
    for (const l of cmd.lines) {
      const vi = p.offers.get(l.vendorItemId)!;
      if (l.quantity < 1 || l.quantity > vi.maxPerOrder) throw new BusinessError(`'${vi.productName}'은(는) 한 번에 ${vi.maxPerOrder}개까지 살 수 있습니다`);
    }

    const t = await now();
    let installDate: string | null = null;
    if ([...p.offers.values()].some((v) => v.deliveryType === "INSTALL")) {
      installDate = cmd.installDate ?? null;
      if (!installDate) throw new BusinessError("양팡설치 상품은 방문 설치일을 골라 주세요");
      if (!(await installDates(region)).includes(installDate)) throw new BusinessError("고를 수 없는 설치일이에요. 설치일을 다시 골라 주세요");
    }
    let customsCode: string | null = null;
    if ([...p.offers.values()].some((v) => v.deliveryType === "GLOBAL")) {
      const saved = (await tx`select customs_code from member where id = ${cmd.memberId}`)[0].customs_code;
      customsCode = !cmd.customsCode || !cmd.customsCode.trim() ? saved : normalizeCustomsCode(cmd.customsCode);
      if (customsCode == null) throw new BusinessError("양팡직구 상품은 개인통관고유부호가 필요해요");
      if (!validCustomsCode(customsCode)) throw new BusinessError("개인통관고유부호는 P로 시작하는 13자리예요 (예: P123456789012)");
      await tx`update member set customs_code = ${customsCode} where id = ${cmd.memberId}`;
    }

    const seq = (await tx`select nextval('order_no_seq') as n`)[0].n;
    const orderNo = "Y" + kstDate(t).slice(2).replaceAll("-", "") + String(seq).padStart(8, "0");

    // 상품 줄 금액 합계
    const items = cmd.lines.map((l, i) => {
      const vi = p.offers.get(l.vendorItemId)!;
      const up = p.unitPrices.get(i)!;
      const d = p.discounts.lines[i];
      const extra = subscriptionDiscount(up.unit * l.quantity, cmd.subscriptionDiscountPercent ?? 0);
      const promised = vi.deliveryType === "INSTALL" && installDate ? installDate : arrivalDate(vi.deliveryType, region, t);
      return { l, vi, up, d, extra, promised, discount: lineDiscount(d) + extra };
    });
    const totalProduct = items.reduce((s, x) => s + x.up.unit * x.l.quantity, 0);
    const discountAmount = items.reduce((s, x) => s + x.discount, 0);
    const cashUsed = items.reduce((s, x) => s + x.d.cash, 0);
    const shippingFee = p.shipping.totalFee;
    const paidAmount = totalProduct - discountAmount - cashUsed + shippingFee;

    const a = address as Record<string, string | null> | null;
    const order = (
      await tx`insert into orders(order_no, member_id, status, recipient, recipient_phone, zipcode, address1, address2, region,
          entrance_type, entrance_note, request_note, total_product_amount, discount_amount, shipping_fee, paid_amount, ordered_at,
          coupon_discount, cash_used, cart_coupon_id, shipping_saved, subscription_id, gift_waiting, customs_code, install_date)
        values (${orderNo}, ${cmd.memberId}, 'PENDING_PAYMENT',
          ${cmd.gift ? cmd.gift.recipientName.trim() : a!.recipient}, ${cmd.gift ? normalizePhone(cmd.gift.recipientPhone) : a!.phone},
          ${cmd.gift ? "-" : a!.zipcode}, ${cmd.gift ? "선물 받는 분이 배송지를 입력하기 전이에요" : a!.address1}, ${cmd.gift ? null : a!.address2},
          ${cmd.gift ? "METRO" : a!.region}, ${cmd.gift ? "FREE" : a!.entrance_type}, ${cmd.gift ? null : a!.entrance_note},
          ${cmd.gift ? null : cmd.requestNote || null}, ${totalProduct}, ${discountAmount}, ${shippingFee}, ${paidAmount}, ${t},
          ${discountAmount}, ${cashUsed}, ${p.discounts.cartCouponId}, ${p.shippingSaved}, ${cmd.subscriptionId ?? null}, ${!!cmd.gift},
          ${customsCode}, ${installDate})
        returning id`
    )[0];
    const orderId: number = order.id;

    const productIds: number[] = [];
    for (let i = 0; i < items.length; i++) {
      const { l, vi, up, d, promised, discount } = items[i];
      // 원자적 재고 차감: 그 사이 다른 주문이 재고를 가져갔으면 실패 → 트랜잭션 전체 취소
      const dec = await tx`update vendor_item set stock = stock - ${l.quantity}, updated_at = now() where id = ${vi.id} and stock >= ${l.quantity}`;
      if (dec.count === 0) throw new BusinessError(`'${vi.productName}'의 재고가 부족합니다`);
      productIds.push(vi.productId);
      if (up.deal) await reserveDeal(tx, up.deal, cmd.memberId, l.quantity, vi.productName);
      await tx`insert into order_item(order_id, vendor_item_id, product_id, seller_id, product_name, option_text, image_url, delivery_type,
          unit_price, quantity, discount_amount, line_amount, status, promised_date, status_changed_at, product_coupon_id, cash_amount, plus_saving, deal_id)
        values (${orderId}, ${vi.id}, ${vi.productId}, ${vi.sellerId}, ${vi.productName}, ${optionTextWithCondition(vi)},
          ${"/images/products/" + vi.productId + "/1.svg"}, ${vi.deliveryType}, ${up.unit}, ${l.quantity}, ${discount}, ${up.unit * l.quantity},
          'PENDING_PAYMENT', ${promised}, ${t}, ${d.productCouponId}, ${d.cash}, ${p.plusSavings.get(i) ?? 0}, ${up.deal?.id ?? null})`;
    }

    if (cmd.gift) {
      const days = (await policies()).GIFT_ACCEPT_DAYS;
      const message = cmd.gift.message && cmd.gift.message.trim() ? cmd.gift.message.trim() : null;
      await tx`insert into gift(order_id, token, sender_name, recipient_name, recipient_phone, message, status, expires_at, created_at)
        values (${orderId}, ${newToken()}, ${cmd.gift.senderName}, ${cmd.gift.recipientName.trim()}, ${normalizePhone(cmd.gift.recipientPhone)},
          ${message}, 'WAITING', ${new Date(t.getTime() + days * 86_400_000)}, ${t})`;
    }

    // 쿠폰 사용 표시 · 캐시 차감
    const used = [...p.chosenProductCoupons.values()];
    if (p.chosenCartCoupon != null) used.push(p.chosenCartCoupon);
    await useCoupons(tx, cmd.memberId, used, orderId);
    await useCash(cmd.memberId, cashUsed, orderId, tx);

    await tx`insert into order_event(order_id, from_status, to_status, actor, note, created_at) values (${orderId}, null, 'PENDING_PAYMENT', 'MEMBER', '주문서 작성', ${t})`;
    await refreshProducts(productIds, tx); // 재고가 0이 되면 품절 표시

    // 파트너스 링크로 들어온 지 24시간 안이면 연결 (자기 링크 제외)
    if (cmd.affiliateCode) await tx`update orders set affiliate_link_id = l.id from affiliate_link l where orders.id = ${orderId} and l.code = ${cmd.affiliateCode} and l.member_id <> ${cmd.memberId}`;
    return { id: orderId, orderNo, paidAmount };
  });
}

function validateGift(g: GiftInfo) {
  if (!g.recipientName || !g.recipientName.trim() || g.recipientName.trim().length > 50) throw new BusinessError("선물 받는 분 이름을 입력해 주세요");
  if (!g.recipientPhone || !/^01\d-?\d{3,4}-?\d{4}$/.test(g.recipientPhone.trim())) throw new BusinessError("선물 받는 분 휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
  if (g.message && g.message.length > 200) throw new BusinessError("선물 메시지는 200자까지 쓸 수 있어요");
}

// ---------------------------------------------------------------- 상태 바꾸기·결제

/** 주문 전체(모든 상품)를 같은 상태로 + 이력 */
async function transition(db: Db, orderId: number, from: string, next: string, actor: string, note: string, t: Date) {
  await db`update order_item set status = ${next}, status_changed_at = ${t} where order_id = ${orderId}`;
  if (next === "PAID") await db`update orders set status = ${next}, paid_at = ${t} where id = ${orderId}`;
  else await db`update orders set status = ${next} where id = ${orderId}`;
  await db`insert into order_event(order_id, from_status, to_status, actor, note, created_at) values (${orderId}, ${from}, ${next}, ${actor}, ${note}, ${t})`;
}

/** 상품 하나의 상태를 바꾸고 주문 상태를 다시 계산한다 */
export async function changeItemStatus(db: Db, orderItemId: number, next: string, t: Date) {
  const extra =
    next === "DELIVERED"
      ? db`, delivered_at = ${t}, delivery_photo_url = ${"/images/delivery/" + orderItemId + ".svg"}`
      : next === "CONFIRMED"
        ? db`, confirmed_at = ${t}`
        : db``;
  const r = await db`update order_item set status = ${next}, status_changed_at = ${t} ${extra} where id = ${orderItemId} returning order_id`;
  const orderId = r[0].order_id as number;
  await refreshOrderStatus(db, orderId);
  return orderId;
}

export async function refreshOrderStatus(db: Db, orderId: number) {
  const statuses = (await db`select status from order_item where order_id = ${orderId}`).map((x) => x.status as string);
  await db`update orders set status = ${orderStatusOf(statuses)} where id = ${orderId}`;
}

type OrderRow = { id: number; order_no: string; member_id: number; status: string; paid_amount: number; cash_used: number; gift_waiting: boolean };

async function orderTitle(db: Db, orderId: number): Promise<{ title: string; image: string | null }> {
  const items = await db`select product_name, image_url from order_item where order_id = ${orderId} order by id`;
  if (items.length === 0) return { title: "", image: null };
  return { title: items.length === 1 ? items[0].product_name : `${items[0].product_name} 외 ${items.length - 1}건`, image: items[0].image_url };
}

async function notifyOrder(db: Db, o: OrderRow, title: string, body: string) {
  const { image } = await orderTitle(db, o.id);
  await notify(o.member_id, "ORDER", title, body, `/my/orders/${o.order_no}`, image, db);
}

/** 모의 결제 결과 반영 */
export async function pay(memberId: number, orderNo: string, method: PaymentMethod, result: "APPROVED" | "FAILED" | "PENDING") {
  await sql.begin(async (tx) => {
    const o = (await tx`select * from orders where order_no = ${orderNo} and member_id = ${memberId} for update`)[0] as OrderRow | undefined;
    if (!o) throw new BusinessError("주문을 찾을 수 없습니다");
    if (o.status !== "PENDING_PAYMENT") throw new BusinessError("이미 처리된 주문입니다");
    const t = await now();
    await tx`insert into mock_payment(order_id, method, amount, status, approved_at, created_at, deposit_deadline, virtual_account)
      values (${o.id}, ${method}, ${o.paid_amount}, ${result}, ${result === "APPROVED" ? t : null}, ${t},
        ${result === "PENDING" ? new Date(t.getTime() + 24 * 3600_000) : null},
        ${result === "PENDING" ? `가상은행 000-${String(o.id % 1_000_000).padStart(6, "0")}-00 (모의)` : null})`;
    const { title } = await orderTitle(tx, o.id);
    if (result === "APPROVED") {
      await transition(tx, o.id, "PENDING_PAYMENT", "PAID", "MEMBER", `모의 결제 승인 (${methodLabel(method)})`, t);
      await increaseSales(tx, o.id);
      await onOrderPaid(tx, o);
      await notifyOrder(tx, o, "주문이 완료되었어요", `${title} · ${num(o.paid_amount)}원 결제`);
    } else if (result === "FAILED") {
      await transition(tx, o.id, "PENDING_PAYMENT", "PAYMENT_FAILED", "MEMBER", "모의 결제 실패", t);
      await restoreStock(tx, o.id);
      await restoreBenefits(tx, o);
    } else {
      await tx`insert into order_event(order_id, from_status, to_status, actor, note, created_at) values (${o.id}, 'PENDING_PAYMENT', 'PENDING_PAYMENT', 'MEMBER', '가상계좌 발급 (모의)', ${t})`;
      await notifyOrder(tx, o, "입금을 기다리고 있어요", `${title} · ${num(o.paid_amount)}원 · 24시간 안에 입금해 주세요 (모의)`);
    }
  });
}

/** 무통장 입금 확인 (모의: 운영자·시뮬레이터) */
export async function confirmDeposit(orderNo: string, actor: string) {
  await sql.begin(async (tx) => {
    const o = (await tx`select * from orders where order_no = ${orderNo} for update`)[0] as OrderRow | undefined;
    if (!o) throw new BusinessError("주문을 찾을 수 없습니다");
    if (o.status !== "PENDING_PAYMENT") throw new BusinessError("입금대기 주문이 아닙니다");
    const t = await now();
    await transition(tx, o.id, "PENDING_PAYMENT", "PAID", actor, "입금 확인 (모의)", t);
    await increaseSales(tx, o.id);
    await onOrderPaid(tx, o);
    const { title } = await orderTitle(tx, o.id);
    await notifyOrder(tx, o, "입금이 확인되었어요", `${title} · 상품 준비를 시작할게요`);
  });
}

async function increaseSales(db: Db, orderId: number) {
  for (const i of await db`select product_id, quantity from order_item where order_id = ${orderId}`) {
    await db`update product set sales_count = sales_count + ${i.quantity} where id = ${i.product_id}`;
  }
}

/** 결제 완료 후속: 행동 로그, 광고 전환, 파트너스 예정 실적, 친구 초대 보상, 선물 링크 */
async function onOrderPaid(db: Db, o: OrderRow) {
  const items = await db`select product_id, line_amount - discount_amount as paid from order_item where order_id = ${o.id}`;
  await recordOrderEvents(o.member_id, items.map((i) => i.product_id));
  const byProduct = new Map<number, number>();
  for (const i of items) byProduct.set(i.product_id, (byProduct.get(i.product_id) ?? 0) + Number(i.paid));
  await attributeOrder(o.member_id, o.id, byProduct, db as typeof sql);
  await partnersOnPaid(db, o.id);
  await inviteFirstPaid(o.member_id, db);
  if (o.gift_waiting) {
    const g = (await db`select * from gift where order_id = ${o.id}`)[0];
    if (g) {
      const pol = await policies();
      const t = await now();
      await db`update gift set expires_at = ${new Date(t.getTime() + pol.GIFT_ACCEPT_DAYS * 86_400_000)} where id = ${g.id}`;
      const d = String(g.recipient_phone).replace(/\D/g, "");
      const masked = d.length < 8 ? g.recipient_phone : `${d.slice(0, 3)}-****-${d.slice(-4)}`;
      const { image } = await orderTitle(db, o.id);
      await notify(o.member_id, "ORDER", "선물 링크를 보냈어요 (모의 문자)",
        `${g.recipient_name}님(${masked})이 배송지를 입력하면 출고돼요 · ${pol.GIFT_ACCEPT_DAYS}일 안에 입력하지 않으면 자동 취소`, `/my/orders/${o.order_no}`, image, db);
    }
  }
}

/** 결제 실패·입금 전 취소: 쓴 쿠폰과 캐시를 돌려준다 */
export async function restoreBenefits(db: Db, o: { id: number; order_no: string; member_id: number; cash_used: number }, why = "결제 취소로 사용 취소") {
  await restoreCouponsForOrder(db, o.id);
  await giveBackCash(o.member_id, o.cash_used, "USE_CANCEL", o.id, `주문 ${o.order_no} ${why}`, db);
}

/** 재고·특가 수량 되돌리기 + 요약 갱신 */
export async function restoreStock(db: Db, orderId: number, itemIds?: number[]) {
  const items = itemIds
    ? await db`select vendor_item_id, quantity, deal_id, product_id from order_item where id in ${sql(itemIds)}`
    : await db`select vendor_item_id, quantity, deal_id, product_id from order_item where order_id = ${orderId}`;
  for (const i of items) {
    await db`update vendor_item set stock = stock + ${i.quantity}, updated_at = now() where id = ${i.vendor_item_id}`;
    if (i.deal_id != null) await db`update deal set sold = greatest(sold - ${i.quantity}, 0) where id = ${i.deal_id}`;
  }
  await refreshProducts(items.map((i) => i.product_id as number), db);
}

/** 결제하지 않은 주문 취소 + 재고 복구 (입금 기한·결제 시간 초과) */
export async function cancelUnpaid(orderId: number, note: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    const o = (await tx`select * from orders where id = ${orderId} for update`)[0] as OrderRow | undefined;
    if (!o || o.status !== "PENDING_PAYMENT") return false;
    const t = await now();
    await tx`update order_item set status = 'CANCELED', status_changed_at = ${t} where order_id = ${orderId}`;
    await tx`update orders set status = 'CANCELED' where id = ${orderId}`;
    await tx`insert into order_event(order_id, from_status, to_status, actor, note, created_at) values (${orderId}, 'PENDING_PAYMENT', 'CANCELED', 'SYSTEM', ${note}, ${t})`;
    await restoreStock(tx, orderId);
    await restoreBenefits(tx, o, "취소로 사용 취소");
    const { title } = await orderTitle(tx, orderId);
    await notifyOrder(tx, o, "주문이 취소되었어요", `${title} · ${note}`);
    return true;
  });
}

/**
 * 상품 하나를 다음 단계로 (시뮬레이터·관리자 강제 진행). 이미 다른 곳에서 바뀌었으면 아무것도 하지 않는다.
 * at: 단계가 바뀐 시각 (밀린 단계를 따라잡을 때 원래 일어났어야 할 시각, 미래면 지금)
 */
export async function advanceItem(orderItemId: number, expected: string, actor: string, note: string | null, at?: Date): Promise<boolean> {
  return sql.begin(async (tx) => {
    const item = (await tx`select oi.*, o.gift_waiting, o.member_id, o.order_no from order_item oi join orders o on o.id = oi.order_id
      where oi.id = ${orderItemId} for update of oi`)[0];
    if (!item || item.status !== expected) return false;
    if (expected === "PAID" && item.gift_waiting) return false; // 선물: 배송지 입력 전에는 출고 준비하지 않는다
    const { nextOf } = await import("./order-status");
    const next = nextOf(expected);
    if (!next) throw new BusinessError("더 진행할 수 없는 상태입니다");
    const t = await now();
    const when = at && at < t ? at : t;
    await changeItemStatus(tx, orderItemId, next, when);
    await tx`insert into order_event(order_id, order_item_id, from_status, to_status, actor, note, created_at)
      values (${item.order_id}, ${orderItemId}, ${expected}, ${next}, ${actor}, ${note}, ${when})`;
    if (next === "CONFIRMED") await earnPurchaseCash(tx, item);
    // 배송 알림
    const title = next === "SHIPPED" ? "상품이 출고되었어요" : next === "DELIVERED" ? (item.delivery_type === "INSTALL" ? "방문 설치가 완료되었어요" : "배송이 완료되었어요") : null;
    if (title) {
      const body = item.product_name + (next === "DELIVERED" ? " · 문 앞 사진을 확인해 보세요" : " · 곧 배송을 시작해요");
      await notify(item.member_id, "DELIVERY", title, body, `/my/orders/${item.order_no}`, item.image_url, tx);
    }
    return true;
  });
}

/** 구매확정 적립: 양페이로 결제한 금액(캐시로 낸 부분 제외)의 1% */
async function earnPurchaseCash(db: Db, item: Record<string, unknown>) {
  const pm = (await db`select method from mock_payment where order_id = ${item.order_id as number} order by id desc limit 1`)[0];
  if (pm?.method !== "YANGPAY") return;
  const base = (item.line_amount as number) - (item.discount_amount as number) - (item.cash_amount as number);
  const pct = (await policies()).PURCHASE_CASH_PERCENT;
  await earnCashOnce(item.member_id as number, Math.floor((base * pct) / 100), "EARN_PURCHASE", item.order_id as number, `구매확정 적립 · ${item.product_name}`, db);
}
