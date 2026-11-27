import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { DAY, kstDate, addDays } from "./kst";

/**
 * 개인화 추천 (Java RecommendationService, 머신러닝 없이 SQL 집계).
 * - 회원님을 위한 추천: 최근 30일 행동(조회 1·담기 3·찜 3·주문 5, 최근 7일 2배)으로 관심 중분류를 고르고 랭킹 높은 상품을 비율대로 섞는다
 * - 함께 본 상품: 같은 회원이 같은 날 함께 본 회원 수 (2명 이상), 30분마다 다시 계산
 * - 다시 살 때가 됐어요: 같은 상품을 2번 이상 샀으면 그 회원의 평균 간격, 아니면 대분류 재구매 주기
 */
export type Interest = { categoryId: number; name: string; score: number };

export async function forYou(memberId: number, limit: number): Promise<{ interests: Interest[]; productIds: number[] }> {
  const t = await now();
  const ms = t.getTime();
  const interests: Interest[] = (
    await sql`select t.mid_id, c.name,
        sum(case e.event_type when 'VIEW' then 1 when 'CART' then 3 when 'WISH' then 3 when 'ORDER' then 5 else 0 end
            * case when e.created_at >= ${new Date(ms - 7 * DAY)} then 2 else 1 end)::float as score
      from user_event e join product p on p.id = e.product_id join category_tree t on t.id = p.category_id
        join category c on c.id = t.mid_id
      where e.member_id = ${memberId} and e.created_at >= ${new Date(ms - 30 * DAY)} and e.created_at <= ${t}
      group by t.mid_id, c.name order by score desc, t.mid_id limit 4`
  ).map((r) => ({ categoryId: r.mid_id, name: r.name, score: r.score }));
  if (interests.length === 0) return { interests: [], productIds: [] };

  const q = quotas(interests.map((i) => i.score), limit);
  const lists: number[][] = [];
  for (let i = 0; i < interests.length; i++) {
    const rows = await sql`select p.id from product p join category_tree t on t.id = p.category_id
      where t.mid_id = ${interests[i].categoryId} and p.status = 'ON_SALE' and not p.sold_out
        and not exists (select 1 from order_item oi join orders o on o.id = oi.order_id
                        where o.member_id = ${memberId} and oi.product_id = p.id and o.ordered_at >= ${new Date(ms - 60 * DAY)})
        and not exists (select 1 from user_event e where e.member_id = ${memberId} and e.product_id = p.id
                        and e.event_type = 'VIEW' and e.created_at >= ${new Date(ms - 3 * DAY)})
      order by p.ranking_score desc, p.sales_count desc, p.id limit ${q[i]}`;
    lists.push(rows.map((r) => r.id));
  }
  return { interests, productIds: interleave(lists, limit) };
}

/** 점수 비율대로 자리를 나눈다. 관심사마다 최소 2자리 */
export function quotas(scores: number[], limit: number): number[] {
  const n = scores.length;
  const q = new Array(n).fill(0);
  if (n === 0 || limit <= 0) return q;
  const min = Math.min(2, Math.floor(limit / n));
  const total = scores.reduce((s, x) => s + Math.max(0, x), 0);
  let used = 0;
  for (let i = 0; i < n; i++) {
    q[i] = min;
    used += min;
  }
  const rest = limit - used;
  let given = 0;
  for (let i = 0; i < n; i++) {
    const extra = total === 0 ? 0 : Math.floor((rest * Math.max(0, scores[i])) / total);
    q[i] += extra;
    given += extra;
  }
  for (let i = 0; given < rest; i = (i + 1) % n, given++) q[i]++;
  return q;
}

/** 관심사별 목록을 번갈아 섞는다. 중복은 한 번만 */
export function interleave(lists: number[][], limit: number): number[] {
  const out = new Set<number>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let k = 0; k < longest && out.size < limit; k++) {
    for (const l of lists) if (k < l.length && out.size < limit) out.add(l[k]);
  }
  return [...out];
}

export async function coViewed(productId: number, limit: number): Promise<number[]> {
  const rows = await sql`select cv.other_id from product_co_view cv join product p on p.id = cv.other_id
    where cv.product_id = ${productId} and p.status = 'ON_SALE' order by p.sold_out, cv.score desc, cv.other_id limit ${limit}`;
  return rows.map((r) => r.other_id);
}

export async function recomputeCoViews(): Promise<number> {
  const t = await now();
  await sql`delete from product_co_view`;
  const r = await sql`insert into product_co_view(product_id, other_id, score)
    with v as (
      select distinct member_id, product_id, (created_at at time zone 'Asia/Seoul')::date as d
      from user_event where event_type = 'VIEW' and created_at >= ${new Date(t.getTime() - 30 * DAY)} and created_at <= ${t}
    ), pairs as (
      select a.product_id as p, b.product_id as o, count(distinct a.member_id) as n
      from v a join v b on a.member_id = b.member_id and a.d = b.d and a.product_id <> b.product_id
      group by a.product_id, b.product_id having count(distinct a.member_id) >= 2
    ), ranked as (
      select p, o, n, row_number() over (partition by p order by n desc, o) as rn from pairs
    )
    select p, o, n from ranked where rn <= 12`;
  return r.count;
}

export type Reorder = { productId: number; lastOrderedAt: Date; cycleDays: number; personal: boolean; lastVendorItemId: number; dueDate: string };

export async function reorders(memberId: number, limit: number): Promise<Reorder[]> {
  const t = await now();
  const rows = await sql`
    with bought as (
      select oi.product_id, o.ordered_at, oi.vendor_item_id
      from order_item oi join orders o on o.id = oi.order_id
      where o.member_id = ${memberId} and o.ordered_at <= ${t}
        and oi.status in ('PAID','PREPARING','SHIPPED','IN_TRANSIT','DELIVERED','CONFIRMED')
    ), agg as (
      select product_id, max(ordered_at) as last_at,
        case when count(*) >= 2 then extract(epoch from max(ordered_at) - min(ordered_at)) / 86400.0 / (count(*) - 1) end as gap,
        (array_agg(vendor_item_id order by ordered_at desc))[1] as last_vi
      from bought group by product_id
    ), cyc as (
      select a.*, case when a.gap >= 3 then round(a.gap)::int else tc.repurchase_days end as days, (a.gap >= 3) as personal
      from agg a join product p on p.id = a.product_id join category_tree t on t.id = p.category_id
        join category tc on tc.id = t.top_id
      where p.status = 'ON_SALE'
    )
    select product_id, last_at, days, coalesce(personal, false) as personal, last_vi
    from cyc
    where days is not null
      and last_at + days * interval '1 day' <= ${t}::timestamptz + interval '3 days'
      and last_at + days * 3 * interval '1 day' > ${t}::timestamptz
    order by last_at + days * interval '1 day', product_id
    limit ${limit}`;
  return rows.map((r) => ({
    productId: r.product_id,
    lastOrderedAt: r.last_at,
    cycleDays: r.days,
    personal: r.personal,
    lastVendorItemId: r.last_vi,
    dueDate: addDays(kstDate(r.last_at), r.days),
  }));
}

/** 가상 회원 한 명이 관심 중분류에서 상품 3~7개를 둘러보고 가끔 담는다 (테스트 계정은 건드리지 않음) */
export async function simulateBrowsing(): Promise<number> {
  const m = await sql`select id from member where status = 'ACTIVE' and email like 'user%@example.com' order by random() limit 1`;
  if (m.length === 0) return 0;
  const memberId = m[0].id;
  const mids = (await sql`select t.mid_id from user_event e join product p on p.id = e.product_id join category_tree t on t.id = p.category_id
    where e.member_id = ${memberId} group by t.mid_id order by count(*) desc limit 3`).map((r) => r.mid_id);
  const mid =
    mids.length > 0 && Math.random() < 0.8
      ? mids[Math.floor(Math.random() * mids.length)]
      : (await sql`select id from category where depth = 2 order by random() limit 1`)[0]?.id;
  if (mid == null) return 0;
  const pool = (await sql`select p.id from product p join category_tree t on t.id = p.category_id
    where t.mid_id = ${mid} and p.status = 'ON_SALE' order by p.ranking_score desc limit 25`).map((r) => r.id);
  if (pool.length === 0) return 0;
  const views = Math.min(pool.length, 3 + Math.floor(Math.random() * 5));
  const t = await now();
  const seen = new Set<number>();
  while (seen.size < views) seen.add(pool[Math.min(pool.length - 1, Math.floor(Math.random() ** 2 * pool.length))]);
  for (const pid of seen) await sql`insert into user_event(member_id, event_type, product_id, created_at) values (${memberId}, 'VIEW', ${pid}, ${t})`;
  if (Math.random() < 0.2) {
    const first = [...seen][0];
    await sql`insert into user_event(member_id, event_type, product_id, created_at) values (${memberId}, 'CART', ${first}, ${t})`;
  }
  return seen.size;
}
