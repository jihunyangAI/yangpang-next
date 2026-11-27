import "server-only";
import { sql } from "./db";
import { BusinessError } from "./flash";
import { CLAIM_TYPE_LABEL } from "./claims";
import { OFFER_SELECT, offerSoldOut, optionText, toOffer } from "./offers";

/** 마이양팡 취소·반품·교환 조회 (Java ClaimController 읽기 부분) */
export type ClaimType = "CANCEL" | "RETURN" | "EXCHANGE";
export const CLAIM_TYPES: ClaimType[] = ["CANCEL", "RETURN", "EXCHANGE"];

/** 신청 화면 데이터. 할 수 있는 상품이 없으면 업무 오류 */
export async function claimForm(memberId: number, orderNo: string, type: ClaimType, item: number | null) {
  const o = (await sql`select * from orders where order_no = ${orderNo} and member_id = ${memberId}`)[0];
  if (!o) return null;
  const items = await sql`select * from order_item where order_id = ${o.id} order by id`;
  const allowed = type === "CANCEL" ? ["PENDING_PAYMENT", "PAID", "PREPARING"] : ["DELIVERED"];
  const eligible = items.filter((i) => allowed.includes(i.status));
  if (eligible.length === 0) throw new BusinessError(CLAIM_TYPE_LABEL[type] + "할 수 있는 상품이 없어요");
  let exchangeItem = null;
  let exchangeOptions: { vendorItemId: number; optionText: string | null; soldOut: boolean }[] = [];
  if (type === "EXCHANGE") {
    exchangeItem = eligible.find((i) => i.id === item) ?? eligible[0];
    const offers = (await sql`${OFFER_SELECT} where i.product_id = ${exchangeItem.product_id} order by vi.id`).map(toOffer);
    exchangeOptions = offers
      .filter((v) => v.id !== exchangeItem!.vendor_item_id)
      .filter((v) => v.salePrice === exchangeItem!.unit_price)
      .filter((v) => v.condition === "NEW") // 리퍼 오퍼로는 교환하지 않는다
      .map((v) => ({ vendorItemId: v.id, optionText: optionText(v), soldOut: offerSoldOut(v) }));
  }
  return { order: o, eligible, exchangeItem, exchangeOptions, pendingPayment: o.status === "PENDING_PAYMENT" };
}

export async function myClaims(memberId: number, page: number, size: number) {
  const [claims, count] = await Promise.all([
    sql`select * from claim where member_id = ${memberId} order by requested_at desc offset ${page * size} limit ${size}`,
    sql`select count(*)::int n from claim where member_id = ${memberId}`,
  ]);
  const items = claims.length === 0 ? [] : await sql`select ci.*, oi.product_name, oi.option_text, oi.quantity, oi.image_url from claim_item ci
    join order_item oi on oi.id = ci.order_item_id where ci.claim_id in ${sql(claims.map((c) => c.id as number))} order by ci.id`;
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    claims: claims.map((c) => ({ ...c, items: items.filter((i) => i.claim_id === c.id) }) as Record<string, any> & { items: typeof items }),
    total: count[0].n as number,
    totalPages: Math.ceil((count[0].n as number) / size),
  };
}

export async function myClaimDetail(memberId: number, claimNo: string) {
  const c = (await sql`select * from claim where claim_no = ${claimNo} and member_id = ${memberId}`)[0];
  if (!c) return null;
  const [items, order, refunds] = await Promise.all([
    sql`select ci.*, oi.product_name, oi.option_text, oi.quantity, oi.image_url from claim_item ci
      join order_item oi on oi.id = ci.order_item_id where ci.claim_id = ${c.id} order by ci.id`,
    sql`select order_no from orders where id = ${c.order_id}`.then((r) => r[0]),
    sql`select * from refund where order_id = ${c.order_id} and claim_id = ${c.id} order by id asc`,
  ]);
  let exchangeTo: string | null = null;
  if (c.claim_type === "EXCHANGE" && items[0]?.exchange_vendor_item_id != null) {
    const v = (await sql`${OFFER_SELECT} where vi.id = ${items[0].exchange_vendor_item_id}`).map(toOffer)[0];
    exchangeTo = v ? optionText(v) : null;
  }
  return { claim: c, items, orderNo: order.order_no as string, refunds, exchangeTo };
}

export const withdrawable = (c: { status: string; claim_type: string }) => c.status === "REQUESTED" && c.claim_type !== "CANCEL";
export const awaitingSeller = (c: { status: string; seller_id: number | null }) => c.seller_id != null && c.status === "PICKED_UP";
