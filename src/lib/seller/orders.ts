import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { BusinessError } from "../flash";
import { advanceItem } from "../orders";

/**
 * 판매자 주문 처리 (Java SellerOrderService): 발주 확인(결제완료 → 상품준비중), 송장 등록(→ 출고완료).
 * 판매자가 손대지 않으면 시뮬레이터가 정해진 시각에 대신 처리한다(가상 판매자).
 * + 상품문의 판매자 답변 (InquiryService.answerAsSeller)
 */
export const CARRIERS = ["가상택배", "연구로지스", "샘플익스프레스"];

async function mine(sellerId: number, orderItemId: number) {
  const item = (await sql`select id, seller_id, status from order_item where id = ${orderItemId}`)[0];
  if (!item) throw new BusinessError("주문 상품이 없어요");
  if (item.seller_id !== sellerId) throw new BusinessError("내 주문이 아니에요");
  return item;
}

/** 발주 확인. 처리한 수 */
export async function confirmOrders(sellerId: number, orderItemIds: number[]): Promise<number> {
  let n = 0;
  for (const id of orderItemIds) {
    const item = await mine(sellerId, id);
    if (item.status === "PAID" && (await advanceItem(id, "PAID", "SELLER", "판매자 발주 확인"))) n++;
  }
  if (n === 0) throw new BusinessError("발주 확인할 수 있는 주문이 없어요 (결제완료 상태만 가능)");
  return n;
}

/** 송장 등록 → 출고완료 */
export async function shipOrder(sellerId: number, orderItemId: number, carrier: string, trackingNo: string) {
  const item = await mine(sellerId, orderItemId);
  if (item.status !== "PREPARING") throw new BusinessError("상품준비중인 주문만 송장을 등록할 수 있어요");
  if (!CARRIERS.includes(carrier)) throw new BusinessError("택배사를 골라 주세요");
  const no = (trackingNo ?? "").replace(/[\s-]/g, "");
  if (!/^[0-9]{10,14}$/.test(no)) throw new BusinessError("송장번호는 숫자 10~14자리예요");
  await sql`update order_item set carrier = ${carrier}, tracking_no = ${no} where id = ${orderItemId}`;
  await advanceItem(orderItemId, "PREPARING", "SELLER", `${carrier} ${no}`);
}

/** 내가 파는 상품의 문의에 답변 (같은 상품의 다른 판매자·운영자가 먼저 답하면 끝) */
export async function answerAsSeller(sellerId: number, inquiryId: number, text: string) {
  const q = (await sql`select id, product_id, answer from product_inquiry where id = ${inquiryId}`)[0];
  if (!q) throw new BusinessError("문의가 없어요");
  const sells = (await sql`select 1 from vendor_item vi join item i on i.id = vi.item_id where vi.seller_id = ${sellerId} and i.product_id = ${q.product_id} and vi.item_condition = 'NEW' limit 1`).length > 0;
  if (!sells) throw new BusinessError("내가 파는 상품의 문의가 아니에요");
  if (q.answer != null) throw new BusinessError("이미 답변한 문의예요");
  if (text == null || text.trim() === "") throw new BusinessError("답변을 입력해 주세요");
  const t = text.trim();
  await sql`update product_inquiry set answer = ${t.length > 2000 ? t.slice(0, 2000) : t}, answered_by = 'SELLER', answer_seller_id = ${sellerId}, answered_at = ${await now()}
    where id = ${inquiryId}`;
}
