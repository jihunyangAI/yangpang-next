import "server-only";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { policies } from "./policy";
import { isYangpangLogistics, arrivalDate, type Region } from "./delivery";
import { kstDate } from "./kst";
import { num } from "./format";
import { changeItemStatus, cancelUnpaid } from "./orders";
import { giveBackCash } from "./cash";
import { restoreCouponsForOrder } from "./coupons";
import { notify } from "./notifications";
import { refreshProducts } from "./product-summary";
import { refurbFromReturn } from "./refurb";
import { isActive } from "./order-status";
import { optionText } from "./offers";

/**
 * 취소·반품·교환·환불 (Java ClaimService). 취소는 즉시 완료, 반품·교환은 접수 → 회수중 → 회수완료(검수) → 완료 (시뮬레이터 진행).
 */
export const CLAIM_TYPE_LABEL: Record<string, string> = { CANCEL: "취소", RETURN: "반품", EXCHANGE: "교환" };
export const CLAIM_STATUS_LABEL: Record<string, string> = {
  REQUESTED: "접수", PICKING_UP: "회수중", PICKED_UP: "회수완료·검수중", COMPLETED: "완료", WITHDRAWN: "철회", REJECTED: "판매자 거절",
};
export const REASONS: [string, string, "CUSTOMER" | "SELLER"][] = [
  ["CHANGE_OF_MIND", "단순 변심", "CUSTOMER"],
  ["WRONG_OPTION", "옵션을 잘못 선택함", "CUSTOMER"],
  ["DEFECTIVE", "상품 불량", "SELLER"],
  ["DAMAGED", "배송 중 파손", "SELLER"],
  ["WRONG_ITEM", "다른 상품이 옴", "SELLER"],
  ["DELAYED", "배송 지연", "SELLER"],
];
export const reasonLabel = (r: string) => REASONS.find(([k]) => k === r)?.[1] ?? r;
export const faultOf = (r: string) => REASONS.find(([k]) => k === r)?.[2] ?? "CUSTOMER";
const restocks = (r: string) => r !== "DEFECTIVE" && r !== "DAMAGED";
export const PICKUP_LABEL: Record<string, string> = { DOOR: "문 앞 회수", CONVENIENCE: "편의점 반품" };
const CANCELLABLE = ["PAID", "PREPARING"];

type Item = Record<string, unknown> & {
  id: number; order_id: number; vendor_item_id: number; product_id: number; seller_id: number; product_name: string;
  delivery_type: string; status: string; quantity: number; line_amount: number; discount_amount: number; cash_amount: number;
  delivered_at: Date | null; unit_price: number; image_url: string | null;
};
type Order = Record<string, unknown> & { id: number; order_no: string; member_id: number; status: string; shipping_fee: number; region: string };

const paidOf = (i: Item) => i.line_amount - i.discount_amount;

/** 환불 금액 (Java RefundCalculator) */
export function refundCalc(itemsPaid: number[], orderShippingFee: number, shippingRefunded: number, allItemsEnded: boolean, returnFee: number) {
  const itemsAmount = itemsPaid.reduce((a, b) => a + b, 0);
  const shippingRefund = allItemsEnded ? Math.max(0, orderShippingFee - shippingRefunded) : 0;
  const gross = itemsAmount + shippingRefund;
  const fee = Math.min(returnFee, gross);
  return { itemsAmount, shippingRefund, returnFee: fee, total: gross - fee };
}

async function loadOrder(db: Db, memberId: number, orderNo: string) {
  const o = (await db`select * from orders where order_no = ${orderNo} and member_id = ${memberId} for update`)[0] as Order | undefined;
  if (!o) throw new BusinessError("주문을 찾을 수 없어요");
  const items = (await db`select * from order_item where order_id = ${o.id} order by id`) as unknown as Item[];
  return { o, items };
}

function pick(items: Item[], ids: number[]) {
  if (!ids || ids.length === 0) throw new BusinessError("상품을 선택해 주세요");
  const set = new Set(ids);
  const picked = items.filter((i) => set.has(i.id));
  if (picked.length !== set.size) throw new BusinessError("주문에 없는 상품이 있어요");
  return picked;
}

/** 이 상품들을 빼면 진행 중인 상품이 하나도 안 남는지 */
const allEndedExcept = (items: Item[], except: Set<number>) => items.filter((i) => !except.has(i.id)).every((i) => !isActive(i.status));

async function moveItem(db: Db, i: Item, next: string, actor: string, note: string, t: Date) {
  const prev = i.status;
  await changeItemStatus(db, i.id, next, t);
  i.status = next;
  await db`insert into order_event(order_id, order_item_id, from_status, to_status, actor, note, created_at) values (${i.order_id}, ${i.id}, ${prev}, ${next}, ${actor}, ${note}, ${t})`;
}

async function newClaim(db: Db, o: Order, type: string, reason: string, detail: string | null, pickup: string | null, fee: number, t: Date) {
  const seq = (await db`select nextval('claim_no_seq') as n`)[0].n;
  const no = "C" + kstDate(t).slice(2).replaceAll("-", "") + String(seq).padStart(7, "0");
  let trimmed = detail && detail.trim() ? detail.trim() : null;
  if (trimmed && trimmed.length > 500) trimmed = trimmed.slice(0, 500);
  const r = await db`insert into claim(claim_no, order_id, member_id, claim_type, status, reason_code, reason_detail, fault, pickup_method,
      return_shipping_fee, refund_amount, requested_at, status_changed_at)
    values (${no}, ${o.id}, ${o.member_id}, ${type}, 'REQUESTED', ${reason}, ${trimmed}, ${faultOf(reason)}, ${pickup}, ${fee}, 0, ${t}, ${t}) returning id`;
  return { id: r[0].id as number, claimNo: no };
}

async function claimStatus(db: Db, claimId: number, next: string, t: Date) {
  await db`update claim set status = ${next}, status_changed_at = ${t}, completed_at = case when ${next} = 'COMPLETED' then ${t}::timestamptz else completed_at end where id = ${claimId}`;
}

async function orderTitle(db: Db, orderId: number) {
  const items = await db`select product_name, image_url from order_item where order_id = ${orderId} order by id`;
  return { title: items.length <= 1 ? (items[0]?.product_name ?? "") : `${items[0].product_name} 외 ${items.length - 1}건`, image: items[0]?.image_url ?? null };
}

async function notifyClaim(db: Db, claimNo: string, o: Order, title: string, detail: string) {
  const { title: t, image } = await orderTitle(db, o.id);
  await notify(o.member_id, "CLAIM", title, `${t} · ${detail}`, `/my/claims/${claimNo}`, image, db);
}

/** 환불: 캐시로 냈던 몫은 양팡캐시로, 나머지는 원결제수단(모의). 주문의 모든 상품이 끝나면 쓴 쿠폰도 돌려준다 */
async function refund(db: Db, claim: { id: number; claimNo: string; type: string }, o: Order, amount: number, items: Item[], t: Date) {
  if (amount > 0) {
    const cashPart = Math.min(amount, items.reduce((s, i) => s + i.cash_amount, 0));
    const moneyPart = amount - cashPart;
    if (cashPart > 0) {
      await db`insert into refund(claim_id, order_id, amount, method, status, created_at) values (${claim.id}, ${o.id}, ${cashPart}, 'CASH', 'COMPLETED', ${t})`;
      await giveBackCash(o.member_id, cashPart, "REFUND", o.id, `${CLAIM_TYPE_LABEL[claim.type]} 환불 (${claim.claimNo})`, db);
    }
    if (moneyPart > 0) await db`insert into refund(claim_id, order_id, amount, method, status, created_at) values (${claim.id}, ${o.id}, ${moneyPart}, 'ORIGINAL', 'COMPLETED', ${t})`;
    await db`update orders set refunded_amount = refunded_amount + ${amount} where id = ${o.id}`;
  }
  const statuses = (await db`select status from order_item where order_id = ${o.id}`).map((r) => r.status as string);
  if (statuses.every((s) => !isActive(s))) await restoreCouponsForOrder(db, o.id);
}

// ---------------------------------------------------------------- 취소 (출고 전)

export async function cancelOrder(memberId: number, orderNo: string, orderItemIds: number[], reason: string, detail: string | null): Promise<string> {
  let unpaidOrderId: number | null = null;
  const no = await sql.begin(async (tx) => {
    const { o, items } = await loadOrder(tx, memberId, orderNo);
    const t = await now();
    // 입금 전 주문은 통째로 취소 (환불할 돈 없음)
    if (o.status === "PENDING_PAYMENT") {
      const c = await newClaim(tx, o, "CANCEL", reason, detail, null, 0, t);
      for (const i of items) await tx`insert into claim_item(claim_id, order_item_id, refund_amount) values (${c.id}, ${i.id}, 0)`;
      await claimStatus(tx, c.id, "COMPLETED", t);
      unpaidOrderId = o.id;
      return c.claimNo;
    }
    return cancelPaid(tx, o, items, pick(items, orderItemIds), reason, detail, "MEMBER", `고객 취소 · ${reasonLabel(reason)}`, t);
  });
  if (unpaidOrderId != null) await cancelUnpaid(unpaidOrderId, "고객 주문 취소 (입금 전)");
  return no;
}

/** 시스템 취소 (선물 배송지 미입력 등): 출고 전 상품을 모두 취소하고 전액 환불(모의) */
export async function cancelBySystem(orderId: number, detail: string): Promise<boolean> {
  const o0 = (await sql`select status from orders where id = ${orderId}`)[0];
  if (!o0) return false;
  if (o0.status === "PENDING_PAYMENT") return cancelUnpaid(orderId, detail);
  return sql.begin(async (tx) => {
    const o = (await tx`select * from orders where id = ${orderId} for update`)[0] as Order;
    const items = (await tx`select * from order_item where order_id = ${orderId} order by id`) as unknown as Item[];
    const targets = items.filter((i) => CANCELLABLE.includes(i.status));
    if (targets.length === 0) return false;
    await cancelPaid(tx, o, items, targets, "CHANGE_OF_MIND", detail, "SYSTEM", detail, await now());
    return true;
  });
}

async function cancelPaid(db: Db, o: Order, all: Item[], items: Item[], reason: string, detail: string | null, actor: string, note: string, t: Date) {
  for (const i of items) {
    if (!CANCELLABLE.includes(i.status)) throw new BusinessError(`'${i.product_name}'은(는) 이미 출고되어 취소할 수 없어요. 배송 완료 후 반품을 신청해 주세요`);
  }
  const ids = new Set(items.map((i) => i.id));
  const r = refundCalc(items.map(paidOf), o.shipping_fee, 0, allEndedExcept(all, ids), 0);
  const c = await newClaim(db, o, "CANCEL", reason, detail, null, 0, t);
  for (const i of items) {
    await db`insert into claim_item(claim_id, order_item_id, refund_amount) values (${c.id}, ${i.id}, ${paidOf(i)})`;
    await moveItem(db, i, "CANCELED", actor, note, t);
    await db`update vendor_item set stock = stock + ${i.quantity}, updated_at = now() where id = ${i.vendor_item_id}`;
    if (i.deal_id != null) await db`update deal set sold = greatest(sold - ${i.quantity}, 0) where id = ${i.deal_id as number}`;
  }
  await db`update claim set refund_amount = ${r.total}, return_shipping_fee = 0 where id = ${c.id}`;
  await claimStatus(db, c.id, "COMPLETED", t);
  await refund(db, { id: c.id, claimNo: c.claimNo, type: "CANCEL" }, o, r.total, items, t);
  await refreshProducts(items.map((i) => i.product_id), db);
  await notifyClaim(db, c.claimNo, o, "주문 취소가 완료되었어요", `${num(r.total)}원 환불 (모의)`);
  return c.claimNo;
}

// ---------------------------------------------------------------- 반품·교환 신청

async function checkReturnable(i: Item, plusMember: boolean, t: Date, what: string) {
  if (i.status !== "DELIVERED") throw new BusinessError(`'${i.product_name}'은(는) 배송 완료 후(구매확정 전)에만 ${what}할 수 있어요`);
  if (i.delivery_type === "FRESH") throw new BusinessError(`신선식품은 ${what}할 수 없어요. 상품에 문제가 있으면 고객센터로 문의해 주세요`);
  const pol = await policies();
  const days = plusMember && isYangpangLogistics(i.delivery_type) ? pol.PLUS_RETURN_WINDOW_DAYS : pol.RETURN_WINDOW_DAYS;
  if (i.delivered_at && t.getTime() > new Date(i.delivered_at).getTime() + days * 86_400_000) {
    throw new BusinessError(`${what} 신청 기간(배송완료 후 ${days}일)이 지났어요`);
  }
}

/** 고객 귀책 반품비 (ways 1=반품 편도, 2=교환 왕복) */
async function returnFee(db: Db, items: Item[], reason: string, plusMember: boolean, ways: number) {
  if (faultOf(reason) === "SELLER") return 0;
  const pol = await policies();
  let fee = 0;
  if (items.some((i) => isYangpangLogistics(i.delivery_type)) && !plusMember) fee += pol.SHIPPING_FEE;
  if (items.some((i) => i.delivery_type === "GLOBAL")) fee += pol.GLOBAL_RETURN_FEE;
  const sellerIds = [...new Set(items.filter((i) => !isYangpangLogistics(i.delivery_type) && i.delivery_type !== "GLOBAL").map((i) => i.seller_id))];
  if (sellerIds.length > 0) for (const s of await db`select shipping_fee from seller where id in ${sql(sellerIds)}`) fee += s.shipping_fee;
  return fee * ways;
}

/** 담긴 상품이 모두 한 판매자의 판매자배송이면 그 판매자 */
function soleSeller(items: Item[]): number | null {
  const sellers = new Set(items.map((i) => i.seller_id));
  return sellers.size === 1 && items.every((i) => !isYangpangLogistics(i.delivery_type)) ? [...sellers][0] : null;
}

export async function requestReturn(memberId: number, plusMember: boolean, orderNo: string, orderItemIds: number[], reason: string, detail: string | null, pickup: string): Promise<string> {
  return sql.begin(async (tx) => {
    const { o, items: all } = await loadOrder(tx, memberId, orderNo);
    const items = pick(all, orderItemIds);
    const t = await now();
    for (const i of items) await checkReturnable(i, plusMember, t, "반품");
    const fee = await returnFee(tx, items, reason, plusMember, 1);
    const est = refundCalc(items.map(paidOf), o.shipping_fee, 0, allEndedExcept(all, new Set(items.map((i) => i.id))), fee);
    const c = await newClaim(tx, o, "RETURN", reason, detail, pickup, fee, t);
    for (const i of items) {
      await tx`insert into claim_item(claim_id, order_item_id, refund_amount) values (${c.id}, ${i.id}, ${paidOf(i)})`;
      await moveItem(tx, i, "RETURN_REQUESTED", "MEMBER", `반품 신청 · ${reasonLabel(reason)}`, t);
    }
    await tx`update claim set refund_amount = ${est.total}, return_shipping_fee = ${est.returnFee}, seller_id = ${soleSeller(items)} where id = ${c.id}`;
    return c.claimNo;
  });
}

export async function requestExchange(memberId: number, plusMember: boolean, orderNo: string, orderItemId: number, newVendorItemId: number, reason: string, detail: string | null, pickup: string): Promise<string> {
  return sql.begin(async (tx) => {
    const { o, items: all } = await loadOrder(tx, memberId, orderNo);
    const item = pick(all, [orderItemId])[0];
    const t = await now();
    await checkReturnable(item, plusMember, t, "교환");
    const target = (await tx`select vi.*, i.product_id, i.option1_value, i.option2_value from vendor_item vi join item i on i.id = vi.item_id where vi.id = ${newVendorItemId}`)[0];
    if (!target) throw new BusinessError("교환할 옵션을 골라 주세요");
    if (target.product_id !== item.product_id) throw new BusinessError("같은 상품의 다른 옵션으로만 교환할 수 있어요");
    if (target.item_condition !== "NEW") throw new BusinessError("리퍼 상품으로는 교환할 수 없어요");
    if (target.sale_price !== item.unit_price) throw new BusinessError("가격이 다른 옵션으로는 교환할 수 없어요. 반품 후 다시 주문해 주세요");
    const dec = await tx`update vendor_item set stock = stock - ${item.quantity}, updated_at = now() where id = ${target.id} and stock >= ${item.quantity}`;
    if (dec.count === 0) throw new BusinessError("교환할 옵션의 재고가 부족해요");
    const fee = await returnFee(tx, [item], reason, plusMember, 2);
    const c = await newClaim(tx, o, "EXCHANGE", reason, detail, pickup, fee, t);
    await tx`insert into claim_item(claim_id, order_item_id, exchange_vendor_item_id, refund_amount) values (${c.id}, ${item.id}, ${target.id}, 0)`;
    await tx`update claim set seller_id = ${soleSeller([item])} where id = ${c.id}`;
    const opt = optionText({ option1: target.option1_value, option2: target.option2_value });
    await moveItem(tx, item, "EXCHANGE_REQUESTED", "MEMBER", `교환 신청 → ${opt} · ${reasonLabel(reason)}`, t);
    await refreshProducts([item.product_id], tx);
    return c.claimNo;
  });
}

async function claimItems(db: Db, claimId: number) {
  return (await db`select ci.exchange_vendor_item_id, ci.refund_amount as ci_refund, oi.* from claim_item ci join order_item oi on oi.id = ci.order_item_id
    where ci.claim_id = ${claimId} order by ci.id`) as unknown as (Item & { exchange_vendor_item_id: number | null })[];
}

/** 반품·교환 철회 (회수 전까지) */
export async function withdrawClaim(memberId: number, claimNo: string) {
  await sql.begin(async (tx) => {
    const c = (await tx`select * from claim where claim_no = ${claimNo} and member_id = ${memberId} for update`)[0];
    if (!c) throw new BusinessError("신청 내역을 찾을 수 없어요");
    if (!(c.status === "REQUESTED" && c.claim_type !== "CANCEL")) throw new BusinessError("이미 회수가 시작되어 철회할 수 없어요");
    const t = await now();
    for (const ci of await claimItems(tx, c.id)) {
      await moveItem(tx, ci, "DELIVERED", "MEMBER", `${CLAIM_TYPE_LABEL[c.claim_type]} 철회`, t);
      if (ci.exchange_vendor_item_id != null) await tx`update vendor_item set stock = stock + ${ci.quantity}, updated_at = now() where id = ${ci.exchange_vendor_item_id}`;
    }
    await claimStatus(tx, c.id, "WITHDRAWN", t);
  });
}

// ---------------------------------------------------------------- 진행 (시뮬레이터·관리자)

async function completeReturn(db: Db, c: Record<string, unknown>, o: Order, when: Date) {
  const items = await claimItems(db, c.id as number);
  const productIds: number[] = [];
  for (const i of items) {
    await moveItem(db, i, "RETURNED", "SYSTEM", "검수 완료 · 반품 완료", when);
    if (restocks(c.reason_code as string)) {
      await db`update vendor_item set stock = stock + ${i.quantity}, updated_at = now() where id = ${i.vendor_item_id}`;
      productIds.push(i.product_id);
    } else if ((await refurbFromReturn(db, i.vendor_item_id, i.quantity, c.reason_code as string)) != null) {
      productIds.push(i.product_id); // 불량·파손 반품은 리퍼마켓으로
    }
  }
  const all = (await db`select status from order_item where order_id = ${o.id}`).map((r) => r.status as string);
  const r = refundCalc(items.map(paidOf), o.shipping_fee, 0, all.every((s) => !isActive(s)), c.return_shipping_fee as number);
  await db`update claim set refund_amount = ${r.total}, return_shipping_fee = ${r.returnFee} where id = ${c.id as number}`;
  c.refund_amount = r.total;
  await refund(db, { id: c.id as number, claimNo: c.claim_no as string, type: "RETURN" }, o, r.total, items, when);
  await refreshProducts(productIds, db);
}

async function completeExchange(db: Db, c: Record<string, unknown>, o: Order, when: Date) {
  const ci = (await claimItems(db, c.id as number))[0];
  const target = (await db`select vi.id, i.option1_value, i.option2_value from vendor_item vi join item i on i.id = vi.item_id where vi.id = ${ci.exchange_vendor_item_id!}`)[0];
  if (restocks(c.reason_code as string)) await db`update vendor_item set stock = stock + ${ci.quantity}, updated_at = now() where id = ${ci.vendor_item_id}`;
  const opt = optionText({ option1: target.option1_value, option2: target.option2_value });
  const promised = arrivalDate(ci.delivery_type, o.region as Region, await now());
  await db`update order_item set vendor_item_id = ${target.id}, option_text = ${opt}, delivered_at = null, delivery_photo_url = null, promised_date = ${promised} where id = ${ci.id}`;
  await moveItem(db, ci, "SHIPPED", "SYSTEM", `교환 상품 재출고 (${opt})`, when);
  await refreshProducts([ci.product_id], db);
}

/** 다음 단계로: 접수 → 회수중 → 회수완료 → 완료(환불 또는 재발송) */
export async function advanceClaim(claimId: number, expected: string, at: Date): Promise<boolean> {
  return sql.begin(async (tx) => {
    const c = (await tx`select * from claim where id = ${claimId} for update`)[0];
    if (!c || c.status !== expected || c.claim_type === "CANCEL") return false;
    const t = await now();
    const when = at < t ? at : t;
    const o = (await tx`select * from orders where id = ${c.order_id} for update`)[0] as Order;
    const isReturn = c.claim_type === "RETURN";
    if (expected === "REQUESTED") {
      await claimStatus(tx, c.id, "PICKING_UP", when);
      for (const ci of await claimItems(tx, c.id)) {
        await moveItem(tx, ci, isReturn ? "RETURN_PICKING_UP" : "EXCHANGE_PICKING_UP", "SYSTEM", `회수 기사 배정 (${c.pickup_method == null ? "문 앞" : PICKUP_LABEL[c.pickup_method]})`, when);
      }
    } else if (expected === "PICKING_UP") {
      await claimStatus(tx, c.id, "PICKED_UP", when);
      if (isReturn) for (const ci of await claimItems(tx, c.id)) await moveItem(tx, ci, "RETURN_PICKED_UP", "SYSTEM", "회수 완료 · 검수중", when);
      else await tx`insert into order_event(order_id, from_status, to_status, actor, note, created_at) values (${o.id}, 'EXCHANGE_PICKING_UP', 'EXCHANGE_PICKING_UP', 'SYSTEM', '교환 상품 회수 완료 · 검수중', ${when})`;
    } else if (expected === "PICKED_UP") {
      if (c.seller_id != null) await tx`update claim set decided_by = 'SYSTEM', reject_reason = null where id = ${c.id}`; // 판매자 기한 초과 자동 승인
      if (isReturn) await completeReturn(tx, c, o, when);
      else await completeExchange(tx, c, o, when);
      await claimStatus(tx, c.id, "COMPLETED", when);
      await notifyClaim(tx, c.claim_no, o, isReturn ? "반품이 완료되었어요" : "교환 상품을 다시 보냈어요", isReturn ? `${num(c.refund_amount)}원 환불 (모의)` : "새 옵션으로 출고했어요");
    } else return false;
    return true;
  });
}

/** 시뮬레이터: 반품·교환 단계 진행 (접수·회수중 12시간, 회수완료 6시간, 판매자 검수는 24시간 안 하면 자동 승인) */
export async function advanceClaims(t: Date): Promise<number> {
  let total = 0;
  for (let round = 0; round < 3; round++) {
    let moved = 0;
    const rows = await sql`select id, status, status_changed_at, seller_id from claim
      where status in ('REQUESTED','PICKING_UP','PICKED_UP') and claim_type <> 'CANCEL' order by status_changed_at limit 300`;
    for (const c of rows) {
      const hours = c.status === "PICKED_UP" ? (c.seller_id != null ? 24 : 6) : 12;
      const due = new Date(new Date(c.status_changed_at).getTime() + hours * 3600_000);
      if (t >= due && (await advanceClaim(c.id, c.status, due))) moved++;
    }
    total += moved;
    if (moved === 0) break;
  }
  return total;
}

// ---------------------------------------------------------------- 판매자 검수 (셀러센터)

async function sellerClaim(db: Db, sellerId: number, claimNo: string) {
  const c = (await db`select * from claim where claim_no = ${claimNo} for update`)[0];
  if (!c || c.seller_id !== sellerId) throw new BusinessError("내 상품의 신청이 아니에요");
  return c;
}

export async function sellerApprove(sellerId: number, claimNo: string) {
  await sql.begin(async (tx) => {
    const c = await sellerClaim(tx, sellerId, claimNo);
    if (c.status !== "PICKED_UP") throw new BusinessError("회수가 끝난(검수 대기) 신청만 승인할 수 있어요");
    const t = await now();
    const o = (await tx`select * from orders where id = ${c.order_id} for update`)[0] as Order;
    const isReturn = c.claim_type === "RETURN";
    await tx`update claim set decided_by = 'SELLER', reject_reason = null where id = ${c.id}`;
    if (isReturn) await completeReturn(tx, c, o, t);
    else await completeExchange(tx, c, o, t);
    await claimStatus(tx, c.id, "COMPLETED", t);
    await notifyClaim(tx, c.claim_no, o, isReturn ? "판매자가 반품을 승인했어요" : "판매자가 교환 상품을 다시 보냈어요", isReturn ? `${num(c.refund_amount)}원 환불 (모의)` : "새 옵션으로 출고했어요");
  });
}

/** 거절: 고객 귀책 신청만. 회수한 상품을 다시 보내고(배송완료로 되돌림) 교환용 재고를 푼다 */
export async function sellerReject(sellerId: number, claimNo: string, reason: string) {
  await sql.begin(async (tx) => {
    const c = await sellerClaim(tx, sellerId, claimNo);
    if (c.status !== "PICKED_UP") throw new BusinessError("회수가 끝난(검수 대기) 신청만 거절할 수 있어요");
    if (c.fault !== "CUSTOMER") throw new BusinessError("판매자 귀책 사유(불량·파손·오배송·지연)는 거절할 수 없어요");
    let r = (reason ?? "").trim();
    if (r.length < 5) throw new BusinessError("거절 사유를 5자 이상 써 주세요");
    if (r.length > 300) r = r.slice(0, 300);
    const t = await now();
    const o = (await tx`select * from orders where id = ${c.order_id} for update`)[0] as Order;
    for (const ci of await claimItems(tx, c.id)) {
      await moveItem(tx, ci, "DELIVERED", "SELLER", `${CLAIM_TYPE_LABEL[c.claim_type]} 거절 · 상품 재발송 (${r})`, t);
      if (ci.exchange_vendor_item_id != null) await tx`update vendor_item set stock = stock + ${ci.quantity}, updated_at = now() where id = ${ci.exchange_vendor_item_id}`;
    }
    await tx`update claim set refund_amount = 0, return_shipping_fee = 0, decided_by = 'SELLER', reject_reason = ${r} where id = ${c.id}`;
    await claimStatus(tx, c.id, "REJECTED", t);
    await notifyClaim(tx, c.claim_no, o, `판매자가 ${CLAIM_TYPE_LABEL[c.claim_type]} 신청을 거절했어요`, `사유: ${r}`);
  });
}
