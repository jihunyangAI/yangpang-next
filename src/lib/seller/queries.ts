import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { addDays, atKst, kstDate } from "../kst";
import { DELIVERY_LABEL, type DeliveryType } from "../delivery";
import { statusLabel } from "../order-status";
import { inquiryTypeLabel } from "../reviews";
import { policies } from "../policy";
import { maskName } from "./seller";

/** 셀러센터 화면용 조회 (Java SellerQueries · SellerSettlementController · SellerAdController의 읽기 SQL) */

const blankToNull = (s: string | null) => (s == null || s.trim() === "" ? null : s);
const deliveryLabel = (t: string) => DELIVERY_LABEL[t as DeliveryType] ?? t;

/** 셀러센터 홈 숫자 */
export async function sellerStats(sellerId: number) {
  const dayStart = atKst(kstDate(await now()));
  const r = (await sql`
    select (select count(*) from vendor_item where seller_id = ${sellerId})::int offers,
           (select count(*) from vendor_item where seller_id = ${sellerId} and is_winner)::int winning,
           (select count(*) from order_item where seller_id = ${sellerId} and status = 'PAID')::int to_confirm,
           (select count(*) from order_item where seller_id = ${sellerId} and status = 'PREPARING')::int to_ship,
           (select coalesce(sum(oi.line_amount), 0) from order_item oi join orders o on o.id = oi.order_id
             where oi.seller_id = ${sellerId} and o.ordered_at >= ${dayStart} and oi.status not in ('CANCELED','PAYMENT_FAILED','PENDING_PAYMENT'))::bigint sales_today,
           (select count(*) from product_inquiry q where q.answer is null and exists (
              select 1 from vendor_item vi join item i on i.id = vi.item_id
               where vi.seller_id = ${sellerId} and i.product_id = q.product_id and vi.item_condition = 'NEW'))::int unanswered,
           (select count(*) from claim where seller_id = ${sellerId} and status = 'PICKED_UP')::int claims_waiting`)[0];
  return {
    offers: r.offers as number,
    winning: r.winning as number,
    toConfirm: r.to_confirm as number,
    toShip: r.to_ship as number,
    salesToday: r.sales_today as number,
    unanswered: r.unanswered as number,
    claimsWaiting: r.claims_waiting as number,
  };
}

export type OfferRow = {
  id: number; productId: number; productName: string; optionText: string | null; listPrice: number; salePrice: number;
  stock: number; status: string; winner: boolean; competitors: number; lowestOther: number | null; deliveryLabel: string;
};

/** 내 판매 오퍼 + 같은 옵션의 경쟁 정보 */
export async function sellerOffers(sellerId: number, q: string | null, losingOnly: boolean): Promise<OfferRow[]> {
  const like = q == null || q.trim() === "" ? null : "%" + q.trim() + "%";
  const rows = await sql`
    select vi.id, p.id product_id, p.name, concat_ws(' / ', i.option1_value, i.option2_value) opt, vi.list_price, vi.sale_price,
           vi.stock, vi.status, vi.is_winner,
           (select count(*) from vendor_item o where o.item_id = vi.item_id and o.id <> vi.id)::int competitors,
           (select min(o.sale_price) from vendor_item o where o.item_id = vi.item_id and o.id <> vi.id
              and o.status = 'ON_SALE' and o.stock > 0) lowest,
           vi.delivery_type
    from vendor_item vi join item i on i.id = vi.item_id join product p on p.id = i.product_id
    where vi.seller_id = ${sellerId} and (${like}::text is null or p.name ilike ${like}) and (not ${losingOnly} or not vi.is_winner)
    order by vi.is_winner, p.id desc, i.sort_order
    limit 200`;
  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.name,
    optionText: blankToNull(r.opt),
    listPrice: r.list_price,
    salePrice: r.sale_price,
    stock: r.stock,
    status: r.status,
    winner: r.is_winner,
    competitors: r.competitors,
    lowestOther: r.lowest,
    deliveryLabel: deliveryLabel(r.delivery_type),
  }));
}

/** 판매자 주문 처리 목록 (status null = 전체) */
export async function sellerOrders(sellerId: number, status: string | null) {
  const rows = await sql`
    select oi.id, o.order_no, o.ordered_at, oi.product_name, oi.option_text, oi.quantity, oi.line_amount, oi.status,
           o.recipient, concat(o.address1, ' ', coalesce(o.address2, '')) address, oi.carrier, oi.tracking_no
    from order_item oi join orders o on o.id = oi.order_id
    where oi.seller_id = ${sellerId} and oi.status <> 'PENDING_PAYMENT' and oi.status <> 'PAYMENT_FAILED'
      and (${status}::text is null or oi.status = ${status})
    order by o.ordered_at desc limit 200`;
  return rows.map((r) => ({
    id: r.id as number,
    orderNo: r.order_no as string,
    orderedAt: r.ordered_at as Date,
    productName: r.product_name as string,
    optionText: r.option_text as string | null,
    quantity: r.quantity as number,
    amount: r.line_amount as number,
    status: r.status as string,
    statusLabel: statusLabel(r.status),
    receiver: maskName(r.recipient),
    address: r.address as string,
    carrier: r.carrier as string | null,
    trackingNo: r.tracking_no as string | null,
  }));
}

/** 카탈로그 매칭용: 기존 상품의 옵션과 현재 위너 */
export async function sellerCatalog(sellerId: number, q: string | null) {
  if (q == null || q.trim() === "") return [];
  const like = "%" + q.trim() + "%";
  const rows = await sql`
    select p.id, p.name, i.id item_id, concat_ws(' / ', i.option1_value, i.option2_value) opt,
           w.sale_price winner_price, s.name winner_seller,
           (select count(*) from vendor_item x where x.item_id = i.id)::int offer_count,
           exists(select 1 from vendor_item x where x.item_id = i.id and x.seller_id = ${sellerId}) mine
    from product p join item i on i.product_id = p.id
    left join vendor_item w on w.item_id = i.id and w.is_winner
    left join seller s on s.id = w.seller_id
    where p.status = 'ON_SALE' and (p.name ilike ${like} or cast(p.id as text) = ${q.trim()})
    order by p.sales_count desc, p.id, i.sort_order
    limit 60`;
  return rows.map((r) => ({
    productId: r.id as number,
    productName: r.name as string,
    itemId: r.item_id as number,
    optionText: blankToNull(r.opt),
    winnerPrice: r.winner_price as number | null,
    winnerSeller: r.winner_seller as string | null,
    offerCount: r.offer_count as number,
    mine: r.mine as boolean,
  }));
}

/** 내가 파는 상품에 달린 문의 */
export async function sellerInquiries(sellerId: number, unansweredOnly: boolean) {
  const rows = await sql`
    select q.id, p.id product_id, p.name, q.inquiry_type, q.content, q.secret, m.name asker, q.created_at, q.answer,
           q.answered_by, q.answered_at
    from product_inquiry q join product p on p.id = q.product_id join member m on m.id = q.member_id
    where exists (select 1 from vendor_item vi join item i on i.id = vi.item_id
                   where vi.seller_id = ${sellerId} and i.product_id = q.product_id and vi.item_condition = 'NEW')
      and (not ${unansweredOnly} or q.answer is null)
    order by (q.answer is null) desc, case when q.answer is null then q.created_at end asc, q.created_at desc
    limit 200`;
  return rows.map((r) => ({
    id: r.id as number,
    productId: r.product_id as number,
    productName: r.name as string,
    typeLabel: inquiryTypeLabel(r.inquiry_type),
    content: r.content as string,
    secret: r.secret as boolean,
    asker: maskName(r.asker),
    createdAt: r.created_at as Date,
    answer: r.answer as string | null,
    answeredBy: r.answered_by as string | null,
    answeredAt: r.answered_at as Date | null,
    answered: r.answer != null,
  }));
}

export const CLAIM_TABS: [string, string, string[]][] = [
  ["WAITING", "검수 대기", ["PICKED_UP"]],
  ["PROGRESS", "회수 진행 중", ["REQUESTED", "PICKING_UP"]],
  ["DONE", "처리 완료", ["COMPLETED", "REJECTED", "WITHDRAWN"]],
];

/** 판매자 반품·교환 (ClaimRepository.findForSeller, 최대 100건) */
export async function sellerClaims(sellerId: number, statuses: string[]) {
  const claims = await sql`select * from claim where seller_id = ${sellerId} and status in ${sql(statuses)} order by requested_at desc limit 100`;
  if (claims.length === 0) return [];
  const items = await sql`select ci.claim_id, oi.product_name, oi.option_text, oi.quantity, oi.image_url
    from claim_item ci join order_item oi on oi.id = ci.order_item_id where ci.claim_id in ${sql(claims.map((c) => c.id as number))} order by ci.id`;
  return claims.map((c) => {
    const awaitingSeller = c.seller_id != null && c.status === "PICKED_UP";
    return {
      id: c.id as number,
      claimNo: c.claim_no as string,
      type: c.claim_type as string,
      status: c.status as string,
      reason: c.reason_code as string,
      fault: c.fault as string,
      reasonDetail: c.reason_detail as string | null,
      refundAmount: c.refund_amount as number,
      returnShippingFee: c.return_shipping_fee as number,
      decidedBy: c.decided_by as string | null,
      rejectReason: c.reject_reason as string | null,
      requestedAt: c.requested_at as Date,
      awaitingSeller,
      rejectable: awaitingSeller && c.fault === "CUSTOMER",
      items: items
        .filter((i) => i.claim_id === c.id)
        .map((i) => ({ productName: i.product_name as string, optionText: i.option_text as string | null, quantity: i.quantity as number, imageUrl: i.image_url as string | null })),
    };
  });
}

/** 정산 상세: 그 주에 정산된 상품 줄 */
export async function settlementItems(settlementId: number) {
  const pol = await policies();
  const rows = await sql`
    select o.order_no, oi.product_name, oi.option_text, oi.delivery_type, oi.unit_price, oi.quantity, (oi.unit_price * oi.quantity)::bigint amount,
           floor(oi.unit_price * oi.quantity * (${pol.SELLER_COMMISSION_PERCENT} + case when oi.delivery_type = 'FULFILLMENT' then ${pol.FULFILLMENT_FEE_PERCENT} else 0 end) / 100.0)::bigint commission,
           oi.confirmed_at
    from order_item oi join orders o on o.id = oi.order_id where oi.settlement_id = ${settlementId} order by oi.confirmed_at, oi.id`;
  return rows.map((r) => ({
    orderNo: r.order_no as string,
    productName: r.product_name as string,
    optionText: r.option_text as string | null,
    deliveryType: r.delivery_type as string,
    unitPrice: r.unit_price as number,
    quantity: r.quantity as number,
    amount: r.amount as number,
    commission: r.commission as number,
    confirmedAt: r.confirmed_at as Date,
  }));
}

/** 판매 통계 (결제 시각 기준, 판매금액 = 단가 x 수량) */
export async function sellerSalesStats(sellerId: number, days: number) {
  const today = kstDate(await now());
  const from = addDays(today, -(days - 1));
  const fromTs = atKst(from);
  const dailyRows = await sql`
    with g as (select generate_series(${from}::date, ${today}::date, interval '1 day')::date as day),
    x as (select (o.paid_at at time zone 'Asia/Seoul')::date as day, count(distinct o.id) as orders, sum(oi.quantity) as qty,
                 sum(oi.unit_price * oi.quantity) as sales,
                 count(*) filter (where oi.status = 'CANCELED') as canceled,
                 count(*) filter (where oi.status = 'RETURNED') as returned
          from order_item oi join orders o on o.id = oi.order_id
          where oi.seller_id = ${sellerId} and o.paid_at >= ${fromTs} group by 1)
    select g.day, coalesce(x.orders, 0)::int orders, coalesce(x.qty, 0)::int qty, coalesce(x.sales, 0)::bigint sales,
           coalesce(x.canceled, 0)::int canceled, coalesce(x.returned, 0)::int returned
    from g left join x on x.day = g.day order by g.day`;
  const daily = dailyRows.map((r) => ({
    day: r.day as string,
    orders: r.orders as number,
    quantity: r.qty as number,
    sales: r.sales as number,
    canceled: r.canceled as number,
    returned: r.returned as number,
  }));
  const t = (await sql`
    select coalesce(count(distinct o.id), 0)::int orders, coalesce(sum(oi.quantity), 0)::int qty, coalesce(sum(oi.unit_price * oi.quantity), 0)::bigint sales,
           (count(*) filter (where oi.status = 'CANCELED'))::int canceled, (count(*) filter (where oi.status = 'RETURNED'))::int returned,
           (select coalesce(sum(d.cost), 0) from ad_stat_daily d join ad_campaign c on c.id = d.campaign_id where c.seller_id = ${sellerId} and d.day >= ${from})::bigint ad_cost,
           (select coalesce(sum(d.sales), 0) from ad_stat_daily d join ad_campaign c on c.id = d.campaign_id where c.seller_id = ${sellerId} and d.day >= ${from})::bigint ad_sales,
           (select count(*) from order_item where seller_id = ${sellerId} and delivered_at >= ${fromTs})::int delivered,
           (select count(*) from claim c join claim_item ci on ci.claim_id = c.id join order_item x on x.id = ci.order_item_id
            where x.seller_id = ${sellerId} and c.fault = 'SELLER' and c.claim_type in ('RETURN', 'EXCHANGE') and c.requested_at >= ${fromTs})::int fault_claims
    from order_item oi join orders o on o.id = oi.order_id where oi.seller_id = ${sellerId} and o.paid_at >= ${fromTs}`)[0];
  const totals = {
    orders: t.orders as number,
    quantity: t.qty as number,
    sales: t.sales as number,
    canceled: t.canceled as number,
    returned: t.returned as number,
    adCost: t.ad_cost as number,
    adSales: t.ad_sales as number,
    delivered: t.delivered as number,
    faultClaims: t.fault_claims as number,
    roas: t.ad_cost === 0 ? 0 : (t.ad_sales * 100) / t.ad_cost,
  };
  const top = (
    await sql`
    select oi.product_id, max(oi.product_name) name, sum(oi.quantity)::int qty, sum(oi.unit_price * oi.quantity)::bigint sales
    from order_item oi join orders o on o.id = oi.order_id
    where oi.seller_id = ${sellerId} and o.paid_at >= ${fromTs} and oi.status not in ('CANCELED', 'PAYMENT_FAILED')
    group by oi.product_id order by 4 desc limit 10`
  ).map((r) => ({ productId: r.product_id as number, name: r.name as string, quantity: r.qty as number, sales: r.sales as number }));
  const maxSales = Math.max(1, ...daily.map((d) => d.sales));
  return { daily, totals, top, maxSales };
}

/** 광고할 수 있는 내 상품 (새 상품 오퍼가 있고 판매 중) */
export async function adProducts(sellerId: number) {
  return (
    await sql`select distinct p.id, p.name from vendor_item vi join item i on i.id = vi.item_id join product p on p.id = i.product_id
      where vi.seller_id = ${sellerId} and vi.item_condition = 'NEW' and p.status = 'ON_SALE' order by p.name limit 300`
  ).map((r) => ({ id: r.id as number, name: r.name as string }));
}
