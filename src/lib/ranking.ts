import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { addDays, kstDate } from "./kst";

/**
 * 양팡 랭킹 (Java RankingService).
 * 지표 7개를 판매 중인 상품 전체에서 백분위(0~1)로 바꾼 뒤 가중합 → ranking_score(0~100). 10분마다 다시 계산.
 */
export const FACTORS = ["SALES", "VIEWS", "CONVERSION", "REVIEW", "PRICE", "DELIVERY", "RETURN"] as const;

export async function rankingWeights() {
  return (await sql`select factor, label, description, weight from ranking_weight order by sort_order`).map((r) => ({
    factor: r.factor as string,
    label: r.label as string,
    description: r.description as string,
    weight: r.weight as number,
  }));
}

/** 주의: sql 조각을 async 함수에서 그대로 돌려주면 await 때 실행돼 버리므로 객체로 감싼다 */
async function normalized() {
  const t = await now();
  const since = new Date(t.getTime() - 30 * 86_400_000);
  const sinceDay = addDays(kstDate(t), -30);
  return { q: sql`with base as (
      select p.id, p.name, p.category_id, p.rep_sale_price as price, p.rep_delivery_type as dt, p.sales_count,
        p.review_count, coalesce(p.rating_avg, 0) as rating,
        coalesce(r.recent_qty, 0) as recent_qty, coalesce(r.orders30, 0) as orders30,
        coalesce(r.returned, 0) as returned, coalesce(r.delivered, 0) as delivered, coalesce(v.views, 0) as views
      from product p
      left join (
        select oi.product_id,
          sum(oi.quantity) filter (where o.paid_at >= ${since} and oi.status not in ('CANCELED','PAYMENT_FAILED')) as recent_qty,
          count(distinct o.id) filter (where o.paid_at >= ${since}) as orders30,
          sum(oi.quantity) filter (where oi.status = 'RETURNED') as returned,
          sum(oi.quantity) filter (where oi.status in ('DELIVERED','CONFIRMED','RETURNED')) as delivered
        from order_item oi join orders o on o.id = oi.order_id group by oi.product_id
      ) r on r.product_id = p.id
      left join (select product_id, sum(views) as views from product_view_daily where day >= ${sinceDay} group by product_id) v on v.product_id = p.id
      where p.status = 'ON_SALE' and p.rep_sale_price is not null
    ), med as (
      select category_id, percentile_cont(0.5) within group (order by price) as m from base group by category_id
    ), raw as (
      select b.id, b.name,
        b.sales_count + 3 * b.recent_qty as sales,
        b.views as views,
        (b.orders30 + 1.0) / (b.views + 20.0) as conversion,
        (10 * 4.0 + b.rating * b.review_count) / (10 + b.review_count) * ln(2 + b.review_count) as review,
        b.price / nullif(med.m, 0) as price_ratio,
        case when b.dt in ('YANGPANG', 'FRESH') then 1.0 when b.dt = 'FULFILLMENT' then 0.8 else 0.4 end as delivery,
        (b.returned + 0.0) / (b.delivered + 5.0) as return_rate
      from base b join med on med.category_id = b.category_id
    ), norm as (
      select id, name,
        percent_rank() over (order by sales) as f_sales,
        percent_rank() over (order by views) as f_views,
        percent_rank() over (order by conversion) as f_conversion,
        percent_rank() over (order by review) as f_review,
        percent_rank() over (order by price_ratio desc) as f_price,
        delivery as f_delivery,
        percent_rank() over (order by return_rate desc) as f_return
      from raw
    )` };
}

async function scoreExpr() {
  const ws = new Map((await rankingWeights()).map((w) => [w.factor, w.weight]));
  const w = (f: string) => Number(ws.get(f) ?? 0);
  const total = FACTORS.reduce((s, f) => s + w(f), 0);
  return { q: sql`round((100.0 * (${w("SALES")}::float8 * f_sales + ${w("VIEWS")}::float8 * f_views + ${w("CONVERSION")}::float8 * f_conversion
    + ${w("REVIEW")}::float8 * f_review + ${w("PRICE")}::float8 * f_price + ${w("DELIVERY")}::float8 * f_delivery + ${w("RETURN")}::float8 * f_return)
    / nullif(${total}::float8, 0))::numeric, 2)` };
}

/** 전체 다시 계산. 점수를 받은 상품 수 */
export async function recomputeRanking(): Promise<number> {
  await sql`update product set ranking_score = 0 where status <> 'ON_SALE' and ranking_score <> 0`;
  const r = await sql`${(await normalized()).q} update product p set ranking_score = ${(await scoreExpr()).q}, ranking_updated_at = ${await now()} from norm where p.id = norm.id`;
  return r.count;
}

/** 가중치 저장 후 바로 다시 계산 */
export async function saveRankingWeights(weights: Record<string, number>) {
  let total = 0;
  for (const f of FACTORS) {
    const w = weights[f] ?? 0;
    if (w < 0 || w > 100) throw new BusinessError("가중치는 0~100 사이로 입력해 주세요");
    total += w;
  }
  if (total === 0) throw new BusinessError("가중치를 하나 이상 0보다 크게 입력해 주세요");
  for (const f of FACTORS) await sql`update ranking_weight set weight = ${weights[f] ?? 0} where factor = ${f}`;
  return recomputeRanking();
}

/** 점수 상위 상품의 지표별 백분위 (관리자 화면) */
export async function rankingTop(limit: number) {
  const rows = await sql`${(await normalized()).q} select id, name, ${(await scoreExpr()).q} as score,
    f_sales, f_views, f_conversion, f_review, f_price, f_delivery, f_return from norm order by score desc, id limit ${limit}`;
  return rows.map((r) => ({
    productId: r.id as number,
    name: r.name as string,
    score: Number(r.score),
    factors: Object.fromEntries(FACTORS.map((f) => [f, Math.round(Number(r["f_" + f.toLowerCase()]) * 1000) / 10])) as Record<string, number>,
  }));
}
