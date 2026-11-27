import "server-only";
import { sql, type Db } from "./db";

/**
 * 판매 오퍼의 가격·재고·상태가 바뀐 뒤 호출 (Java ProductSummaryService + WinnerSql + ProductSummarySql).
 * 1) 아이템 위너 다시 고르기: 점수 = 가격 경쟁력 x 0.60 + 배송 x 0.25 + 판매자 점수 x 0.15 (리퍼는 경쟁 제외)
 * 2) 상품 요약 컬럼(rep_*, sold_out): 위너 중 구매 가능한 것 우선, 그다음 최저가
 */
export async function refreshProducts(productIds: number[], db: Db = sql) {
  const ids = [...new Set(productIds)];
  if (ids.length === 0) return;
  await db`update vendor_item vi set is_winner = (vi.id = w.winner_id)
    from (
      select distinct on (s.item_id) s.item_id, s.id as winner_id
      from (
        select vi2.id, vi2.item_id, vi2.created_at,
          (vi2.stock <= 0 or vi2.status <> 'ON_SALE') as unavailable,
          0.60 * (100.0 * min(vi2.sale_price) filter (where vi2.stock > 0 and vi2.status = 'ON_SALE') over (partition by vi2.item_id) / vi2.sale_price)
          + 0.25 * (case when vi2.delivery_type in ('YANGPANG','FRESH','FULFILLMENT') then 100 else 40 end)
          + 0.15 * sel.score as score
        from vendor_item vi2 join item i on i.id = vi2.item_id join seller sel on sel.id = vi2.seller_id
        where i.product_id in ${sql(ids)} and sel.status = 'ACTIVE' and vi2.item_condition = 'NEW'
      ) s
      order by s.item_id, s.unavailable, s.score desc nulls last, s.created_at, s.id
    ) w
    where vi.item_id = w.item_id`;
  await db`update product p
    set rep_vendor_item_id = r.vendor_item_id, rep_sale_price = r.sale_price, rep_list_price = r.list_price,
        rep_plus_price = r.plus_price, rep_delivery_type = r.delivery_type, sold_out = r.sold_out, updated_at = now()
    from (
      select distinct on (i.product_id) i.product_id, vi.id as vendor_item_id, vi.sale_price, vi.list_price, vi.plus_price, vi.delivery_type,
        (vi.stock <= 0 or vi.status <> 'ON_SALE') as sold_out
      from vendor_item vi join item i on i.id = vi.item_id
      where vi.is_winner and i.product_id in ${sql(ids)}
      order by i.product_id, (vi.stock <= 0 or vi.status <> 'ON_SALE'), vi.sale_price
    ) r
    where r.product_id = p.id`;
}

/** 전체 다시 계산 (관리자·판매자 일괄 변경 후) */
export async function refreshAllProducts(db: Db = sql) {
  const ids = (await db`select id from product`).map((r) => r.id as number);
  for (let i = 0; i < ids.length; i += 500) await refreshProducts(ids.slice(i, i + 500), db);
}
