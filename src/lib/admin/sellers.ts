import "server-only";
import { sql } from "../db";
import { BusinessError } from "../flash";

/** 관리자 판매자 관리 (Java AdminSellerController + SellerQueries.sellersForAdmin + SellerService) */

export const SELLER_TYPE_LABEL: Record<string, string> = { DIRECT: "양팡 직매입", FULFILLMENT: "판매자양팡", MARKETPLACE: "판매자배송" };

export async function sellersForAdmin() {
  return sql`select s.id, s.name, s.seller_type, s.business_no, s.ceo_name, s.status, s.score, s.created_at,
      (select count(*) from vendor_item v where v.seller_id = s.id)::int as offers,
      (select count(*) from vendor_item v where v.seller_id = s.id and v.is_winner)::int as winning,
      (select string_agg(m.email, ', ') from seller_member sm join member m on m.id = sm.member_id where sm.seller_id = s.id) as accounts,
      (select count(*) from seller_sanction x where x.seller_id = s.id and x.type = 'WARNING'
        and x.created_at >= now() - interval '30 days')::int as warnings
    from seller s order by (s.status = 'PENDING') desc, s.id`;
}

export async function adminSeller(id: number) {
  return (await sql`select * from seller where id = ${id}`)[0] ?? null;
}

/** 운영자 승인 → 담당 회원에게 판매자 역할 부여 */
export async function approveSeller(sellerId: number) {
  const r = await sql`update seller set status = 'ACTIVE' where id = ${sellerId} returning id`;
  if (r.length === 0) throw new BusinessError("판매자가 없어요");
  await sql`update member set role = 'SELLER', updated_at = now()
    where id in (select member_id from seller_member where seller_id = ${sellerId}) and role = 'USER'`;
}

export async function rejectSeller(sellerId: number) {
  const r = await sql`update seller set status = 'REJECTED' where id = ${sellerId} returning id`;
  if (r.length === 0) throw new BusinessError("판매자가 없어요");
}

// ------------------------------------------------------------------ 정산 현황 (Java AdminReportController.settlements)

export async function settlementWeeks() {
  return sql`select period_start, count(*)::int sellers, sum(item_count)::int items, sum(sales_amount)::bigint sales, sum(commission)::bigint commission,
      sum(ad_cost)::bigint ad_cost, sum(payout)::bigint payout, (count(*) filter (where status = 'PAID'))::int paid
    from settlement group by period_start order by period_start desc limit 12`;
}

export async function settlementBySeller() {
  return sql`select s.id, s.name, count(st.id)::int as weeks, coalesce(sum(st.sales_amount), 0)::bigint as sales,
      coalesce(sum(st.commission), 0)::bigint as commission, coalesce(sum(st.ad_cost), 0)::bigint as ad_cost,
      coalesce(sum(st.payout), 0)::bigint as payout, coalesce(sum(st.payout) filter (where st.status = 'SCHEDULED'), 0)::bigint as scheduled
    from seller s join settlement st on st.seller_id = s.id
    group by s.id, s.name order by sales desc`;
}
