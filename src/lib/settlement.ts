import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { policies } from "./policy";
import { addDays, dayOfWeek, kstDate, atKst } from "./kst";
import { notify } from "./notifications";
import { num } from "./format";
import { refreshAllProducts, refreshProducts } from "./product-summary";

/**
 * 판매자 정산 (Java SettlementService, 모의 지급) + 판매자 점수 (SellerScoreService) + 제재 (SanctionService).
 * 정산: 판매자 x 주(월~일, KST), 판매금액 - 수수료(10%, 판매자양팡 +5%) - 광고비, 지급일 = 주가 끝난 다음 월요일 + 7일.
 * 양팡 직매입(DIRECT)은 정산·점수·제재에서 뺀다.
 */
async function today() {
  return kstDate(await now());
}

export function weekStart(date: string) {
  const dow = dayOfWeek(date); // 0=일
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

export async function settleDue(): Promise<number> {
  const pol = await policies();
  const thisWeek = weekStart(await today());
  const cutoff = atKst(thisWeek);
  const weeks = await sql`select oi.seller_id, date_trunc('week', oi.confirmed_at at time zone 'Asia/Seoul')::date as wk
      from order_item oi join seller s on s.id = oi.seller_id
      where oi.status = 'CONFIRMED' and oi.settlement_id is null and s.seller_type <> 'DIRECT' and oi.confirmed_at < ${cutoff}
      group by 1, 2
    union
    select c.seller_id, date_trunc('week', d.day)::date
      from ad_stat_daily d join ad_campaign c on c.id = d.campaign_id join seller s on s.id = c.seller_id
      where d.day < ${thisWeek} and d.cost > 0 and s.seller_type <> 'DIRECT'
        and not exists (select 1 from settlement st where st.seller_id = c.seller_id and st.period_start = date_trunc('week', d.day)::date)
      group by 1, 2
    order by 2, 1`;
  const unsettled = await sql`update order_item oi set settlement_id = null from settlement st
    where st.id = oi.settlement_id and st.status = 'SCHEDULED' and oi.status <> 'CONFIRMED' returning st.id`;
  for (const id of new Set(unsettled.map((r) => r.id as number))) await recompute(id, pol.SELLER_COMMISSION_PERCENT, pol.FULFILLMENT_FEE_PERCENT);

  const find = async (sellerId: number, start: string) => (await sql`select id, status from settlement where seller_id = ${sellerId} and period_start = ${start}`)[0];
  const create = async (sellerId: number, start: string) =>
    (await sql`insert into settlement(seller_id, period_start, period_end, pay_date, created_at)
      values (${sellerId}, ${start}, ${addDays(start, 7)}, ${addDays(start, 7 + pol.SETTLEMENT_PAY_AFTER_DAYS)}, ${await now()}) returning id`)[0].id as number;
  let created = 0;
  for (const w of weeks) {
    const sellerId = w.seller_id as number;
    const start = w.wk as string;
    let s = await find(sellerId, start);
    let id: number;
    if (!s) {
      id = await create(sellerId, start);
      created++;
    } else if (s.status === "PAID") {
      const last = addDays(thisWeek, -7);
      s = await find(sellerId, last);
      if (!s) {
        id = await create(sellerId, last);
        created++;
      } else if (s.status === "PAID") continue;
      else id = s.id;
    } else id = s.id;
    await sql`update order_item set settlement_id = ${id} where seller_id = ${sellerId} and status = 'CONFIRMED' and settlement_id is null
      and confirmed_at >= ${atKst(start)} and confirmed_at < ${atKst(addDays(start, 7))}`;
    await recompute(id, pol.SELLER_COMMISSION_PERCENT, pol.FULFILLMENT_FEE_PERCENT);
  }
  for (const r of await sql`select id from settlement where status = 'SCHEDULED'`) await recompute(r.id, pol.SELLER_COMMISSION_PERCENT, pol.FULFILLMENT_FEE_PERCENT);
  return created + (await payDue());
}

async function recompute(id: number, commissionPct: number, fulfillmentPct: number) {
  await sql`update settlement s set item_count = x.n, sales_amount = x.sales, commission = x.comm, ad_cost = coalesce(ad.cost, 0),
      payout = x.sales - x.comm - coalesce(ad.cost, 0)
    from (select count(*) as n, coalesce(sum(unit_price * quantity), 0) as sales,
            coalesce(sum(floor(unit_price * quantity * (${commissionPct} + case when delivery_type = 'FULFILLMENT' then ${fulfillmentPct} else 0 end) / 100.0)), 0)::bigint as comm
          from order_item where settlement_id = ${id}) x
    left join lateral (select sum(d.cost) as cost from ad_stat_daily d join ad_campaign c on c.id = d.campaign_id
                       join settlement s2 on s2.id = ${id} where c.seller_id = s2.seller_id
                       and d.day >= s2.period_start and d.day < s2.period_end) ad on true
    where s.id = ${id} and s.status = 'SCHEDULED'`;
}

async function payDue(): Promise<number> {
  const td = await today();
  const due = await sql`update settlement set status = 'PAID', paid_at = ${await now()} where status = 'SCHEDULED' and pay_date <= ${td}
    returning id, seller_id, payout, period_start`;
  const recent = addDays(td, -7);
  for (const d of due) {
    // 처음 켰을 때 지난 1년치가 한꺼번에 지급되므로, 알림은 지급일이 최근 7일인 것만
    if (addDays(d.period_start, 14) < recent) continue;
    for (const m of await sql`select member_id from seller_member where seller_id = ${d.seller_id}`) {
      await notify(m.member_id, "ORDER", "정산금이 지급되었어요 (모의)", `${d.period_start} 주 정산 · ${num(d.payout)}원`, "/seller/settlements", null);
    }
  }
  return due.length;
}

export async function settlementList(sellerId: number, limit: number) {
  return (await sql`select * from settlement where seller_id = ${sellerId} order by period_start desc limit ${limit}`).map(toRow);
}

export async function settlementOne(sellerId: number, id: number) {
  const r = (await sql`select * from settlement where seller_id = ${sellerId} and id = ${id}`)[0];
  return r ? toRow(r) : null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRow(r: any) {
  return {
    id: r.id as number,
    periodStart: r.period_start as string,
    periodEnd: r.period_end as string,
    lastDay: addDays(r.period_end, -1),
    itemCount: r.item_count as number,
    salesAmount: r.sales_amount as number,
    commission: r.commission as number,
    adCost: r.ad_cost as number,
    payout: r.payout as number,
    status: r.status as string,
    paid: r.status === "PAID",
    payDate: r.pay_date as string,
  };
}

/** 이번 주(아직 정산 전) 예상치 */
export async function settlementEstimate(sellerId: number) {
  const pol = await policies();
  const thisWeek = weekStart(await today());
  const r = (await sql`select count(*)::int n, coalesce(sum(unit_price * quantity), 0)::bigint sales,
      coalesce(sum(floor(unit_price * quantity * (${pol.SELLER_COMMISSION_PERCENT} + case when delivery_type = 'FULFILLMENT' then ${pol.FULFILLMENT_FEE_PERCENT} else 0 end) / 100.0)), 0)::bigint comm,
      (select coalesce(sum(d.cost), 0) from ad_stat_daily d join ad_campaign c on c.id = d.campaign_id where c.seller_id = ${sellerId} and d.day >= ${thisWeek})::bigint ad
    from order_item where seller_id = ${sellerId} and status = 'CONFIRMED' and settlement_id is null`)[0];
  return { itemCount: r.n as number, salesAmount: r.sales as number, commission: r.comm as number, adCost: r.ad as number, payout: r.sales - r.comm - r.ad };
}

// ---------------------------------------------------------------- 판매자 점수

export const ratingPart = (sum: number, count: number) => 40 * Math.max(0, Math.min(1, ((sum + 4.0 * 5) / (count + 5) - 1) / 4));
export const claimPart = (delivered: number, fault: number) => 35 * Math.max(0, 1 - (fault / Math.max(delivered, 20)) * 10);
export const inquiryPart = (inq: number, ans: number) => (inq === 0 ? 25 : (25.0 * Math.min(ans, inq)) / inq);
export const scoreTotal = (sum: number, reviews: number, delivered: number, fault: number, inq: number, ans: number) =>
  Math.round((ratingPart(sum, reviews) + claimPart(delivered, fault) + inquiryPart(inq, ans)) * 10) / 10;
export const scoreGrade = (s: number) => (s >= 85 ? "우수" : s >= 60 ? "보통" : s >= 40 ? "주의" : "위험");

/** 시뮬레이터: 오늘(시뮬레이션 날짜) 점수가 없으면 계산 */
export async function recomputeSellerScoresIfStale(): Promise<number> {
  const done = await sql`select 1 from seller_score_daily where day = ${await today()} limit 1`;
  return done.length > 0 ? 0 : recomputeSellerScores();
}

export async function recomputeSellerScores(): Promise<number> {
  const t = await now();
  const day = await today();
  const pol = await policies();
  const rows = await sql`with s as (select id from seller where status in ('ACTIVE', 'SUSPENDED') and seller_type <> 'DIRECT'),
      rv as (select oi.seller_id, sum(r.rating) as total, count(*) as n from review r join order_item oi on oi.id = r.order_item_id
             where r.created_at >= ${t}::timestamptz - interval '90 days' group by 1),
      dl as (select seller_id, count(*) as n from order_item where delivered_at >= ${t}::timestamptz - interval '30 days' group by 1),
      cl as (select oi.seller_id, count(*) as n from claim c join claim_item ci on ci.claim_id = c.id join order_item oi on oi.id = ci.order_item_id
             where c.fault = 'SELLER' and c.claim_type in ('RETURN', 'EXCHANGE') and c.requested_at >= ${t}::timestamptz - interval '30 days' group by 1),
      w as (select distinct i.product_id, vi.seller_id from vendor_item vi join item i on i.id = vi.item_id where vi.is_winner),
      iq as (select w.seller_id, count(*) as n,
               count(*) filter (where q.answer_seller_id = w.seller_id and q.answered_at <= q.created_at + interval '48 hours') as a
             from product_inquiry q join w on w.product_id = q.product_id
             where q.created_at >= ${t}::timestamptz - interval '30 days' and q.created_at <= ${t}::timestamptz - interval '48 hours'
             group by 1)
    select s.id, coalesce(rv.total, 0)::float8 as total, coalesce(rv.n, 0)::int as reviews, coalesce(dl.n, 0)::int as delivered,
      coalesce(cl.n, 0)::int as claims, coalesce(iq.n, 0)::int as inq, coalesce(iq.a, 0)::int as ans
    from s left join rv on rv.seller_id = s.id left join dl on dl.seller_id = s.id left join cl on cl.seller_id = s.id
    left join iq on iq.seller_id = s.id order by s.id`;
  for (const r of rows) {
    const score = scoreTotal(r.total, r.reviews, r.delivered, r.claims, r.inq, r.ans);
    await sql`insert into seller_score_daily(seller_id, day, score, rating_avg, review_count, delivered, seller_fault_claims, inquiries, answered_48h)
      values (${r.id}, ${day}, ${score}, ${r.reviews === 0 ? null : Math.round((r.total / r.reviews) * 100) / 100}, ${r.reviews}, ${r.delivered}, ${r.claims}, ${r.inq}, ${r.ans})
      on conflict (seller_id, day) do update set score = excluded.score, rating_avg = excluded.rating_avg, review_count = excluded.review_count,
        delivered = excluded.delivered, seller_fault_claims = excluded.seller_fault_claims, inquiries = excluded.inquiries, answered_48h = excluded.answered_48h`;
    await sql`update seller set score = ${Math.round(score)} where id = ${r.id}`;
    if (score < pol.SELLER_WARNING_SCORE && !(await sanctionedRecently(r.id, "WARNING", 7))) {
      await warnSeller(r.id, `판매자 점수 ${score}점 (${pol.SELLER_WARNING_SCORE}점 미만): 반품·교환, 문의 답변, 리뷰 평점을 확인해 주세요`, "SYSTEM");
    }
  }
  await refreshAllProducts(); // 점수가 아이템 위너(15%)에 들어가므로 다시 고른다
  return rows.length;
}

export async function latestSellerScore(sellerId: number) {
  const r = (await sql`select * from seller_score_daily where seller_id = ${sellerId} order by day desc limit 1`)[0];
  if (!r) return null;
  const ratingAvg = r.rating_avg == null ? null : Number(r.rating_avg);
  return {
    score: Number(r.score),
    ratingAvg,
    reviewCount: r.review_count as number,
    delivered: r.delivered as number,
    faultClaims: r.seller_fault_claims as number,
    inquiries: r.inquiries as number,
    answered48h: r.answered_48h as number,
    ratingPart: ratingPart(ratingAvg == null ? 0 : ratingAvg * r.review_count, r.review_count),
    claimPart: claimPart(r.delivered, r.seller_fault_claims),
    inquiryPart: inquiryPart(r.inquiries, r.answered_48h),
    claimRatePercent: r.delivered === 0 ? 0 : (r.seller_fault_claims * 100) / r.delivered,
    grade: scoreGrade(Number(r.score)),
  };
}

export async function sellerScoreTrend(sellerId: number, days: number) {
  return (await sql`select day, score from seller_score_daily where seller_id = ${sellerId} and day > ${addDays(await today(), -days)} order by day`).map((r) => ({
    day: r.day as string,
    score: Number(r.score),
  }));
}

// ---------------------------------------------------------------- 제재

export const SANCTION_LABEL: Record<string, string> = { WARNING: "경고", SUSPEND: "판매 정지", LIFT: "정지 해제" };

function sanctionReason(r: string | null | undefined) {
  if (!r || r.trim().length < 5) throw new BusinessError("제재 사유를 5자 이상 적어 주세요");
  const t = r.trim();
  return t.length > 300 ? t.slice(0, 300) : t;
}

async function notifySeller(sellerId: number, title: string, body: string) {
  for (const m of await sql`select member_id from seller_member where seller_id = ${sellerId}`) await notify(m.member_id, "ORDER", title, body, "/seller", null);
}

export async function sanctionedRecently(sellerId: number, type: string, days: number) {
  const t = await now();
  return (await sql`select 1 from seller_sanction where seller_id = ${sellerId} and type = ${type} and created_at >= ${t}::timestamptz - make_interval(days => ${days}) limit 1`).length > 0;
}

export async function warnSeller(sellerId: number, reason: string, actor: string) {
  const s = (await sql`select status from seller where id = ${sellerId}`)[0];
  if (!s) throw new BusinessError("판매자가 없어요");
  if (s.status !== "ACTIVE" && s.status !== "SUSPENDED") throw new BusinessError("입점 승인된 판매자만 제재할 수 있어요");
  const r = sanctionReason(reason);
  await sql`insert into seller_sanction(seller_id, type, reason, actor, offer_ids, created_at) values (${sellerId}, 'WARNING', ${r}, ${actor}, null, ${await now()})`;
  await notifySeller(sellerId, "판매자 경고를 받았어요", r);
}

export async function suspendSeller(sellerId: number, reason: string): Promise<number> {
  const s = (await sql`select status, seller_type from seller where id = ${sellerId}`)[0];
  if (!s) throw new BusinessError("판매자가 없어요");
  if (s.status !== "ACTIVE") throw new BusinessError("판매 중인 판매자만 정지할 수 있어요");
  if (s.seller_type === "DIRECT") throw new BusinessError("양팡 직매입은 정지할 수 없어요");
  const r = sanctionReason(reason);
  const stopped = await sql`update vendor_item vi set status = 'STOPPED', updated_at = now() from item i
    where i.id = vi.item_id and vi.seller_id = ${sellerId} and vi.status = 'ON_SALE' returning vi.id, i.product_id`;
  await sql`update seller set status = 'SUSPENDED' where id = ${sellerId}`;
  await sql`insert into seller_sanction(seller_id, type, reason, actor, offer_ids, created_at)
    values (${sellerId}, 'SUSPEND', ${r}, 'ADMIN', ${stopped.map((x) => x.id as number)}::bigint[], ${await now()})`;
  await refreshProducts(stopped.map((x) => x.product_id as number));
  await notifySeller(sellerId, "판매가 정지되었어요", `${r} · 판매 중이던 상품 ${stopped.length}개가 판매중지됐어요`);
  return stopped.length;
}

export async function liftSeller(sellerId: number, reason: string): Promise<number> {
  const s = (await sql`select status from seller where id = ${sellerId}`)[0];
  if (!s) throw new BusinessError("판매자가 없어요");
  if (s.status !== "SUSPENDED") throw new BusinessError("판매 정지 중인 판매자가 아니에요");
  const r = sanctionReason(reason);
  const last = (await sql`select offer_ids from seller_sanction where seller_id = ${sellerId} and type = 'SUSPEND' order by id desc limit 1`)[0];
  const ids: number[] = (last?.offer_ids ?? []).map(Number);
  const products = ids.length === 0 ? [] : await sql`update vendor_item vi set status = 'ON_SALE', updated_at = now() from item i
    where i.id = vi.item_id and vi.id in ${sql(ids)} and vi.status = 'STOPPED' returning i.product_id`;
  await sql`update seller set status = 'ACTIVE' where id = ${sellerId}`;
  await sql`insert into seller_sanction(seller_id, type, reason, actor, offer_ids, created_at) values (${sellerId}, 'LIFT', ${r}, 'ADMIN', null, ${await now()})`;
  await refreshProducts([...new Set(products.map((x) => x.product_id as number))]);
  await notifySeller(sellerId, "판매 정지가 해제되었어요", `멈췄던 상품 ${products.length}개를 다시 판매해요`);
  return products.length;
}

export async function sanctionHistory(sellerId: number) {
  return (await sql`select id, type, reason, actor, coalesce(cardinality(offer_ids), 0)::int offers, created_at from seller_sanction where seller_id = ${sellerId} order by id desc limit 30`).map((r) => ({
    id: r.id as number,
    type: r.type as string,
    label: SANCTION_LABEL[r.type],
    reason: r.reason as string,
    actor: r.actor as string,
    offers: r.offers as number,
    createdAt: r.created_at as Date,
  }));
}
