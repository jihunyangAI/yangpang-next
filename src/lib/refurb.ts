import "server-only";
import { sql, type Db } from "./db";

/**
 * 리퍼마켓 (Java RefurbService). 불량·파손으로 반품돼 재고로 돌아가지 못한 상품을 검수 등급을 매겨 다시 판다.
 * 배송 중 파손 → 리퍼 상(72%), 상품 불량 → 리퍼 중(55%). 같은 옵션·같은 등급 리퍼 오퍼가 있으면 재고만 늘린다.
 */
export const REFURB_OUTLET_NAME = "양팡 리퍼마켓";
export const PRICE_RATE: Record<string, number> = { NEW: 1.0, REFURB_BEST: 0.85, REFURB_GOOD: 0.72, REFURB_FAIR: 0.55 };

export const gradeFor = (reason: string) => (reason === "DAMAGED" ? "REFURB_GOOD" : "REFURB_FAIR");

async function outletId(db: Db): Promise<number> {
  const s = await db`select id from seller where name = ${REFURB_OUTLET_NAME} order by id limit 1`;
  if (s.length > 0) return s[0].id;
  return (
    await db`insert into seller(name, seller_type, business_no, ceo_name, business_address, cs_phone, shipping_fee, score, status, created_at)
      values (${REFURB_OUTLET_NAME}, 'DIRECT', '000-00-99999', '양팡', '서울특별시 가상구 연구로 99', '010-0000-9999', 3000, 95, 'ACTIVE', now()) returning id`
  )[0].id;
}

/** 리퍼 오퍼 추가 (재고 늘리기 또는 새 오퍼). 오퍼 id */
export async function addRefurb(db: Db, originalVendorItemId: number, grade: string, quantity: number, note: string): Promise<number | null> {
  const o = (await db`select * from vendor_item where id = ${originalVendorItemId}`)[0];
  if (!o || o.item_condition !== "NEW") return null; // 리퍼를 다시 리퍼로 만들지 않는다
  const outlet = await outletId(db);
  const existing = (await db`select id from vendor_item where item_id = ${o.item_id} and seller_id = ${outlet} and item_condition = ${grade} limit 1`)[0];
  if (existing) {
    await db`update vendor_item set stock = stock + ${quantity}, updated_at = now() where id = ${existing.id}`;
    return existing.id;
  }
  const price = Math.max(100, Math.round((o.sale_price * PRICE_RATE[grade]) / 10.0) * 10);
  return (
    await db`insert into vendor_item(item_id, seller_id, list_price, sale_price, stock, delivery_type, max_per_order, is_winner, status, created_at, updated_at, item_condition, refurb_note)
      values (${o.item_id}, ${outlet}, ${o.sale_price}, ${price}, ${quantity}, 'YANGPANG', 1, false, 'ON_SALE', now(), now(), ${grade}, ${note}) returning id`
  )[0].id;
}

/** 반품 검수 완료 상품 → 리퍼 오퍼 */
export async function refurbFromReturn(db: Db, vendorItemId: number, quantity: number, reason: string) {
  const note = reason === "DAMAGED" ? "배송 중 파손으로 반품된 상품을 검수했어요. 기능은 정상이에요" : "불량으로 반품된 상품을 점검·수리했어요. 외관 흠집이 있을 수 있어요";
  return addRefurb(db, vendorItemId, gradeFor(reason), quantity, note);
}
