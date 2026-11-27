import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { policies } from "./policy";
import { addDays, kstDate } from "./kst";
import { arrivalDate, dayText } from "./delivery";
import { notify } from "./notifications";
import { num } from "./format";
import { offerById, offerSoldOut, optionTextWithCondition } from "./offers";
import { pay, placeOrder, subscriptionDiscount } from "./orders";
import { findMembership, benefitActive } from "./membership";
import { productImage } from "./catalog";

/**
 * 정기배송 (Java SubscriptionService). 신청하면 첫 회차를 바로 주문·결제(모의), 이후에는 배송 예정일 이틀 전에 시뮬레이터가 주문.
 * 쿠폰·캐시는 쓰지 않고 상품 금액의 5%(관리자 설정)를 깎는다. 재고가 없거나 판매가 멈춘 회차는 건너뛰고 알린다.
 */
export const ORDER_LEAD_DAYS = 2;
export const MAX_QUANTITY = 10;

const validateCycle = (w: number) => {
  if (w !== 1 && w !== 2 && w !== 4) throw new BusinessError("배송 주기는 1·2·4주 중에서 골라 주세요");
};
const validateQuantity = (q: number) => {
  if (!(q >= 1 && q <= MAX_QUANTITY)) throw new BusinessError(`정기배송 수량은 1~${MAX_QUANTITY}개예요`);
};
const validateMethod = (m: string | null) => {
  if (!m || m === "BANK") throw new BusinessError("정기배송은 자동 결제라 무통장입금을 쓸 수 없어요");
};

async function today() {
  return kstDate(await now());
}

async function discountPercent() {
  return (await policies()).SUBSCRIPTION_DISCOUNT_PERCENT;
}

export async function isSubscribable(productId: number) {
  const r = await sql`select tc.repurchase_days from product p join category_tree t on t.id = p.category_id join category tc on tc.id = t.top_id where p.id = ${productId}`;
  return r.length > 0 && r[0].repurchase_days != null;
}

async function offer(vendorItemId: number) {
  const vi = await offerById(vendorItemId);
  if (!vi) throw new BusinessError("상품을 찾을 수 없어요");
  if (vi.condition !== "NEW") throw new BusinessError("리퍼·반품 상품은 정기배송을 신청할 수 없어요");
  return vi;
}

async function myAddress(memberId: number, addressId: number | null) {
  if (addressId == null) throw new BusinessError("배송지를 선택해 주세요");
  if ((await sql`select 1 from address where id = ${addressId} and member_id = ${memberId}`).length === 0) throw new BusinessError("배송지를 선택해 주세요");
}

/** 신청 화면용 미리보기 */
export async function previewSubscription(plusMember: boolean, vendorItemId: number, quantity: number, cycleWeeks: number) {
  validateCycle(cycleWeeks);
  validateQuantity(quantity);
  const vi = await offer(vendorItemId);
  const unit = plusMember && vi.plusPrice != null ? vi.plusPrice : vi.salePrice;
  const amount = unit * quantity;
  const discount = subscriptionDiscount(amount, await discountPercent());
  return { offer: vi, quantity, cycleWeeks, unitPrice: unit, amount, discount, pay: amount - discount, firstArrival: arrivalDate(vi.deliveryType, "METRO", await now()) };
}

/** 정기배송 신청 → 첫 회차를 바로 주문·결제. 첫 회차가 실패하면 신청도 남기지 않는다 */
export async function subscribe(memberId: number, vendorItemId: number, quantity: number, cycleWeeks: number, addressId: number | null, method: string, customsCode: string | null) {
  validateCycle(cycleWeeks);
  validateQuantity(quantity);
  validateMethod(method);
  const vi = await offer(vendorItemId);
  if (offerSoldOut(vi)) throw new BusinessError("품절된 상품은 정기배송을 신청할 수 없어요");
  if (!(await isSubscribable(vi.productId))) throw new BusinessError("정기배송을 고를 수 없는 상품이에요");
  if ((await sql`select 1 from subscription where member_id = ${memberId} and vendor_item_id = ${vendorItemId} and status = 'ACTIVE'`).length > 0) {
    throw new BusinessError("이미 정기배송 중인 상품이에요. 마이양팡 > 정기배송에서 수량·주기를 바꿔 주세요");
  }
  await myAddress(memberId, addressId);
  const id = (
    await sql`insert into subscription(member_id, vendor_item_id, product_id, quantity, cycle_weeks, address_id, method, status, next_delivery_date, rounds, skipped, created_at)
      values (${memberId}, ${vendorItemId}, ${vi.productId}, ${quantity}, ${cycleWeeks}, ${addressId}, ${method}, 'ACTIVE', ${await today()}, 0, 0, ${await now()}) returning id`
  )[0].id as number;
  try {
    await placeRound(id, true, customsCode);
  } catch (e) {
    await sql`delete from subscription where id = ${id}`;
    throw e;
  }
  return id;
}

/** 시뮬레이터: 주문일이 된 정기배송을 주문·결제(모의) */
export async function runSubscriptionsDue(): Promise<number> {
  const last = addDays(await today(), ORDER_LEAD_DAYS);
  const ids = (await sql`select id from subscription where status = 'ACTIVE' and next_delivery_date <= ${last} order by next_delivery_date, id`).map((r) => r.id as number);
  let n = 0;
  for (const id of ids) {
    try {
      if (await placeRound(id, false, null)) n++;
    } catch (e) {
      console.warn(`[정기배송] #${id} 회차 처리 실패:`, e);
    }
  }
  return n;
}

async function placeRound(subId: number, first: boolean, customsCode: string | null): Promise<boolean> {
  const s = (await sql`select * from subscription where id = ${subId}`)[0];
  const td = await today();
  if (!s || s.status !== "ACTIVE" || (!first && td < addDays(s.next_delivery_date, -ORDER_LEAD_DAYS))) return false;
  const m = await findMembership(s.member_id);
  const plus = m != null && benefitActive(m);
  const addressId: number | null =
    s.address_id ?? (await sql`select id from address where member_id = ${s.member_id} order by is_default desc, id asc limit 1`)[0]?.id ?? null;
  let order: { orderNo: string; paidAmount: number };
  try {
    if (addressId == null) throw new BusinessError("배송지가 없어요. 배송지를 등록해 주세요");
    const vi = await offerById(s.vendor_item_id);
    if (!vi || vi.status !== "ON_SALE") throw new BusinessError("상품 판매가 멈췄어요");
    if (vi.stock < s.quantity) throw new BusinessError(`재고가 부족해요 (남은 수량 ${vi.stock}개)`);
    order = await placeOrder({
      memberId: s.member_id,
      plusMember: plus,
      addressId,
      requestNote: null,
      lines: [{ vendorItemId: s.vendor_item_id, quantity: s.quantity }],
      selection: { auto: false, productCoupons: new Map(), cartCouponId: null, cashRequested: 0 },
      expectedAmount: null,
      gift: null,
      subscriptionId: s.id,
      subscriptionDiscountPercent: await discountPercent(),
      customsCode,
    });
  } catch (e) {
    if (first || !(e instanceof BusinessError)) throw e;
    await skipRound(subId, "이번 회차를 보내지 못했어요: " + e.message);
    return false;
  }
  await pay(s.member_id, order.orderNo, s.method, "APPROVED");
  const o = (await sql`select o.id, (select max(promised_date) from order_item where order_id = o.id) as promised,
      (select product_name from order_item where order_id = o.id order by id limit 1) as title,
      (select image_url from order_item where order_id = o.id order by id limit 1) as image
    from orders o where order_no = ${order.orderNo}`)[0];
  const promised: string = o.promised ?? td;
  const next = addDays(promised, s.cycle_weeks * 7);
  const r = await sql`update subscription set rounds = rounds + 1, last_delivery_date = ${promised}, next_delivery_date = ${next}, last_note = null where id = ${subId} returning rounds`;
  if (!first) {
    await notify(s.member_id, "ORDER", `정기배송 ${r[0].rounds}회차를 주문했어요`,
      `${o.title} · ${num(order.paidAmount)}원 자동 결제 (모의) · ${dayText(promised, await now())} 도착 예정`, `/my/orders/${order.orderNo}`, o.image);
  }
  return true;
}

async function skipRound(subId: number, note: string) {
  const n = note.length > 200 ? note.slice(0, 200) : note;
  const s = (await sql`update subscription set skipped = skipped + 1, next_delivery_date = next_delivery_date + (cycle_weeks * 7), last_note = ${n}
    where id = ${subId} returning member_id, next_delivery_date`)[0];
  await notify(s.member_id, "ORDER", "정기배송 한 회차를 건너뛰었어요", `${note} · 다음 배송은 ${dayText(s.next_delivery_date, await now())} 예정`, "/my/subscriptions", null);
}

// ---------------------------------------------------------------- 관리 (MY-09)

export async function mySubscriptions(memberId: number) {
  const subs = await sql`select * from subscription where member_id = ${memberId} order by status asc, id desc`;
  if (subs.length === 0) return [];
  const m = await findMembership(memberId);
  const plus = m != null && benefitActive(m);
  const addresses = await sql`select * from address where member_id = ${memberId} order by is_default desc, id asc`;
  const fallback = addresses.find((a) => a.is_default) ?? null;
  const pct = await discountPercent();
  const out = [];
  for (const s of subs) {
    const vi = (await offerById(s.vendor_item_id))!;
    const unit = plus && vi.plusPrice != null ? vi.plusPrice : vi.salePrice;
    const a = s.address_id != null ? addresses.find((x) => x.id === s.address_id) : fallback;
    const addr = !a ? "배송지 없음" : (s.address_id == null ? "기본 배송지 · " : "") + `${a.recipient} · ${a.address1}`;
    const orders = await sql`select order_no, ordered_at, status, paid_amount from orders where subscription_id = ${s.id} order by ordered_at desc limit 5`;
    const amount = unit * s.quantity;
    out.push({
      id: s.id as number,
      status: s.status as string,
      active: s.status === "ACTIVE",
      quantity: s.quantity as number,
      cycleWeeks: s.cycle_weeks as number,
      addressId: s.address_id as number | null,
      method: s.method as string,
      nextDeliveryDate: s.next_delivery_date as string,
      nextOrderDate: addDays(s.next_delivery_date, -ORDER_LEAD_DAYS),
      rounds: s.rounds as number,
      skipped: s.skipped as number,
      lastNote: s.last_note as string | null,
      productId: s.product_id as number,
      vendorItemId: s.vendor_item_id as number,
      productName: vi.productName,
      optionText: optionTextWithCondition(vi),
      imageUrl: productImage(s.product_id, 1, vi.categoryName),
      unitPrice: unit,
      soldOut: offerSoldOut(vi),
      addressText: addr,
      orders: orders.map((o) => ({ orderNo: o.order_no as string, orderedAt: o.ordered_at as Date, status: o.status as string, paidAmount: o.paid_amount as number })),
      discountPercent: pct,
      roundPrice: amount - subscriptionDiscount(amount, pct),
    });
  }
  return out;
}

async function activeOf(memberId: number, id: number) {
  const s = (await sql`select * from subscription where id = ${id} and member_id = ${memberId}`)[0];
  if (!s) throw new BusinessError("정기배송을 찾을 수 없어요");
  if (s.status !== "ACTIVE") throw new BusinessError("해지한 정기배송이에요");
  return s;
}

export async function changeCycle(memberId: number, id: number, weeks: number) {
  validateCycle(weeks);
  const s = await activeOf(memberId, id);
  const td = await today();
  const base = s.last_delivery_date ? addDays(s.last_delivery_date, weeks * 7) : addDays(td, weeks * 7);
  const earliest = addDays(td, ORDER_LEAD_DAYS + 1);
  await sql`update subscription set cycle_weeks = ${weeks}, next_delivery_date = ${base < earliest ? earliest : base} where id = ${id}`;
}

export async function changeSubQuantity(memberId: number, id: number, quantity: number) {
  validateQuantity(quantity);
  const s = await activeOf(memberId, id);
  const vi = await offer(s.vendor_item_id);
  if (quantity > vi.maxPerOrder) throw new BusinessError(`이 상품은 한 번에 ${vi.maxPerOrder}개까지 살 수 있어요`);
  await sql`update subscription set quantity = ${quantity} where id = ${id}`;
}

export async function changeSubAddress(memberId: number, id: number, addressId: number | null) {
  await myAddress(memberId, addressId);
  await activeOf(memberId, id);
  await sql`update subscription set address_id = ${addressId} where id = ${id}`;
}

export async function changeSubMethod(memberId: number, id: number, method: string) {
  validateMethod(method);
  await activeOf(memberId, id);
  await sql`update subscription set method = ${method} where id = ${id}`;
}

export async function skipNext(memberId: number, id: number) {
  await activeOf(memberId, id);
  return (await sql`update subscription set skipped = skipped + 1, next_delivery_date = next_delivery_date + (cycle_weeks * 7), last_note = null
    where id = ${id} returning next_delivery_date`)[0].next_delivery_date as string;
}

export async function cancelSubscription(memberId: number, id: number) {
  await activeOf(memberId, id);
  await sql`update subscription set status = 'CANCELED', canceled_at = ${await now()} where id = ${id}`;
}
