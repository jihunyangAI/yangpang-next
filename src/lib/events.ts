import "server-only";
import { sql } from "./db";
import { now } from "./clock";

/** 회원 행동 로그 (Java UserEventService): 조회·담기·찜·주문·검색. 개인화 추천과 함께 본 상품 계산에 쓴다 */
export type EventType = "VIEW" | "CART" | "WISH" | "ORDER" | "SEARCH";

export async function recordProductEvent(memberId: number | null | undefined, type: EventType, productId: number) {
  if (memberId == null) return;
  await sql`insert into user_event(member_id, event_type, product_id, created_at) values (${memberId}, ${type}, ${productId}, ${await now()})`;
}

/** 장바구니 담기: 판매 오퍼 id로 상품을 찾아 기록 */
export async function recordCartEvent(memberId: number, vendorItemId: number) {
  await sql`insert into user_event(member_id, event_type, product_id, created_at)
    select ${memberId}, 'CART', i.product_id, ${await now()} from vendor_item vi join item i on i.id = vi.item_id where vi.id = ${vendorItemId}`;
}

export async function recordOrderEvents(memberId: number, productIds: number[]) {
  const t = await now();
  for (const pid of [...new Set(productIds)]) {
    await sql`insert into user_event(member_id, event_type, product_id, created_at) values (${memberId}, 'ORDER', ${pid}, ${t})`;
  }
}

export async function recordSearchEvent(memberId: number | null | undefined, keyword: string) {
  if (memberId == null || !keyword.trim()) return;
  const k = keyword.trim();
  await sql`insert into user_event(member_id, event_type, keyword, created_at) values (${memberId}, 'SEARCH', ${k.length > 100 ? k.slice(0, 100) : k}, ${await now()})`;
}
