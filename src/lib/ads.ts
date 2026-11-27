import "server-only";
import { createHmac, randomInt } from "node:crypto";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { addDays, kstDate } from "./kst";

/**
 * 검색 광고 (Java AdService, 연구용 모의 과금).
 * - 검색어와 키워드가 정확히 같으면 후보. 광고 순위 = 입찰가 × 품질(0.5 + 양팡 랭킹 점수/100)
 * - 클릭당 비용 = 바로 아래 순위를 이기는 데 필요한 금액 + 10원 (입찰가를 넘지 않음, 마지막은 최소 100원)
 * - 같은 노출에서 여러 번 눌러도 한 번만 과금. 하루 예산을 다 쓰면 그날은 노출 안 함
 * - 클릭한 회원이 24시간 안에 그 상품을 사면 전환
 */
export const MIN_BID = 100;
export const MAX_BID = 10_000;
export const MIN_BUDGET = 1_000;
const CLICK_TOKEN_TTL_S = 3600;
const CONVERSION_WINDOW_MS = 24 * 3600_000;

type Bidder = { keywordId: number; campaignId: number; productId: number; bid: number; quality: number };
export type Winner = { keywordId: number; campaignId: number; productId: number; bid: number; cpc: number };

const secret = () => process.env.AD_SECRET ?? "yangpang-dev-ad-secret";

export function normalizeAdKeyword(keyword: string | null | undefined): string | null {
  if (keyword == null) return null;
  const k = keyword.trim().replace(/\s+/g, " ").toLowerCase();
  return k ? (k.length > 50 ? k.slice(0, 50) : k) : null;
}

async function today(): Promise<string> {
  return kstDate(await now());
}

export const quality = (rankingScore: number) => 0.5 + Math.max(0, Math.min(100, rankingScore)) / 100;

export function auction(bidders: Bidder[], n: number): Winner[] {
  const rank = (b: Bidder) => b.bid * b.quality;
  const sorted = [...bidders].sort((a, b) => rank(b) - rank(a) || a.keywordId - b.keywordId);
  const seen = new Set<number>();
  const unique = sorted.filter((b) => (seen.has(b.productId) ? false : (seen.add(b.productId), true)));
  const out: Winner[] = [];
  for (let i = 0; i < unique.length && out.length < n; i++) {
    const b = unique[i];
    let cpc = i + 1 < unique.length ? Math.ceil(rank(unique[i + 1]) / b.quality) + 10 : MIN_BID;
    cpc = Math.max(MIN_BID, Math.min(b.bid, cpc));
    out.push({ keywordId: b.keywordId, campaignId: b.campaignId, productId: b.productId, bid: b.bid, cpc });
  }
  return out;
}

/** 검색어에 맞는 광고 (최대 n개, 한 상품은 한 번) */
export async function matchAds(query: string, n: number): Promise<Winner[]> {
  const k = normalizeAdKeyword(query);
  if (!k || n <= 0) return [];
  const day = await today();
  const rows = await sql`select k.id, c.id as campaign_id, c.product_id, k.bid, p.ranking_score
    from ad_keyword k join ad_campaign c on c.id = k.campaign_id join product p on p.id = c.product_id
    where k.keyword = ${k} and c.status = 'ACTIVE' and p.status = 'ON_SALE' and not p.sold_out
      and exists (select 1 from vendor_item vi join item i on i.id = vi.item_id
                  where vi.seller_id = c.seller_id and i.product_id = c.product_id
                    and vi.status = 'ON_SALE' and vi.stock > 0 and vi.item_condition = 'NEW')
      and coalesce((select sum(s.cost) from ad_stat_daily s where s.campaign_id = c.id and s.day = ${day}), 0) < c.daily_budget`;
  return auction(
    rows.map((r) => ({ keywordId: r.id, campaignId: r.campaign_id, productId: r.product_id, bid: r.bid, quality: quality(Number(r.ranking_score)) })),
    n,
  );
}

export async function recordImpressions(winners: Winner[]) {
  const day = await today();
  for (const w of winners) {
    await sql`insert into ad_stat_daily(campaign_id, keyword_id, day, impressions) values (${w.campaignId}, ${w.keywordId}, ${day}, 1)
      on conflict (campaign_id, keyword_id, day) do update set impressions = ad_stat_daily.impressions + 1`;
  }
}

function sign(keywordId: number, cpc: number, ts: number, nonce: string): string {
  return createHmac("sha256", secret()).update(`${keywordId}:${cpc}:${ts}:${nonce}`).digest("base64url").slice(0, 32);
}

/** 광고 클릭 주소 (키워드·비용·시각에 서명) — 노출마다 다른 nonce */
export async function clickUrl(w: Winner): Promise<string> {
  const ts = Math.floor((await now()).getTime() / 1000);
  const nonce = randomInt(0, 2 ** 40).toString(36);
  return `/ad/click?k=${w.keywordId}&c=${w.cpc}&t=${ts}&n=${nonce}&s=${sign(w.keywordId, w.cpc, ts, nonce)}`;
}

/** 클릭 처리: 서명이 맞고 1시간 안이면 한 번만 과금. 이동할 상품 id (키워드가 없으면 null) */
export async function adClick(keywordId: number, cpc: number, ts: number, nonce: string | null, sig: string | null, memberId: number | null): Promise<number | null> {
  const k = await sql`select k.campaign_id, c.product_id from ad_keyword k join ad_campaign c on c.id = k.campaign_id where k.id = ${keywordId}`;
  if (k.length === 0) return null;
  const { campaign_id: campaignId, product_id: productId } = k[0];
  const t = await now();
  const valid = sig != null && nonce != null && sig === sign(keywordId, cpc, ts, nonce) && ts >= t.getTime() / 1000 - CLICK_TOKEN_TTL_S && cpc >= MIN_BID && cpc <= MAX_BID;
  if (!valid) return productId; // 위조·만료 링크: 상품으로는 보내되 과금하지 않음
  const ins = await sql`insert into ad_click(token, campaign_id, keyword_id, product_id, member_id, cost, created_at)
    values (${sig}, ${campaignId}, ${keywordId}, ${productId}, ${memberId}, ${cpc}, ${t}) on conflict (token) do nothing`;
  if (ins.count > 0) {
    await sql`insert into ad_stat_daily(campaign_id, keyword_id, day, clicks, cost) values (${campaignId}, ${keywordId}, ${kstDate(t)}, 1, ${cpc})
      on conflict (campaign_id, keyword_id, day) do update set clicks = ad_stat_daily.clicks + 1, cost = ad_stat_daily.cost + excluded.cost`;
  }
  return productId;
}

/** 결제된 주문: 그 회원이 24시간 안에 광고를 눌렀던 상품이면 전환 (상품마다 가장 최근 클릭 하나) */
export async function attributeOrder(memberId: number, orderId: number, amountByProduct: Map<number, number>, db = sql): Promise<number> {
  const t = await now();
  let n = 0;
  for (const [productId, amount] of amountByProduct) {
    const c = await db`select id, campaign_id, keyword_id, created_at from ad_click
      where member_id = ${memberId} and product_id = ${productId} and order_id is null
        and created_at >= ${new Date(t.getTime() - CONVERSION_WINDOW_MS)} and created_at <= ${t}
      order by created_at desc limit 1`;
    if (c.length === 0) continue;
    await db`update ad_click set order_id = ${orderId} where id = ${c[0].id}`;
    await db`insert into ad_stat_daily(campaign_id, keyword_id, day, conversions, sales)
      values (${c[0].campaign_id}, ${c[0].keyword_id}, ${kstDate(c[0].created_at)}, 1, ${amount})
      on conflict (campaign_id, keyword_id, day) do update
      set conversions = ad_stat_daily.conversions + 1, sales = ad_stat_daily.sales + excluded.sales`;
    n++;
  }
  return n;
}

// ---------------------------------------------------------------- 셀러센터: 캠페인 관리

export function parseKeywords(text: string | null | undefined): Map<string, number> {
  const out = new Map<string, number>();
  if (!text) return out;
  for (const line of text.split(/[\n,]/)) {
    let l = line.trim().replace(/\s+/g, " ");
    if (!l) continue;
    let bid = 300;
    const sp = l.lastIndexOf(" ");
    if (sp > 0 && /^\d+$/.test(l.slice(sp + 1).replace(/,/g, ""))) {
      bid = parseInt(l.slice(sp + 1), 10);
      l = l.slice(0, sp).trim();
    }
    const kw = normalizeAdKeyword(l);
    if (!kw) continue;
    if (kw.length > 50) throw new BusinessError("키워드는 50자까지예요: " + kw);
    if (bid < MIN_BID || bid > MAX_BID) throw new BusinessError(`입찰가는 100~10,000원이에요: ${kw} ${bid}`);
    out.set(kw, bid);
  }
  if (out.size > 20) throw new BusinessError("키워드는 캠페인당 20개까지예요");
  return out;
}

export function relevant(keyword: string, productText: string | null): boolean {
  if (productText == null) return false;
  const t = productText.toLowerCase();
  return keyword.toLowerCase().split(" ").every((w) => !w.trim() || t.includes(w));
}

async function checkRelevant(productId: number, keywords: Iterable<string>) {
  const r = await sql`select lower(concat_ws(' ', p.name, b.name, c1.name, c2.name, c3.name)) as text
    from product p left join brand b on b.id = p.brand_id join category_tree t on t.id = p.category_id
    join category c1 on c1.id = t.id join category c2 on c2.id = t.mid_id join category c3 on c3.id = t.top_id
    where p.id = ${productId}`;
  const text = r[0]?.text ?? null;
  for (const kw of keywords) {
    if (!relevant(kw, text)) throw new BusinessError(`'${kw}'은(는) 이 상품과 관련 없는 키워드예요. 상품명·브랜드·카테고리에 들어 있는 말로 정해 주세요`);
  }
}

export async function createCampaign(sellerId: number, productId: number, dailyBudget: number, keywordsText: string): Promise<number> {
  if (dailyBudget < MIN_BUDGET) throw new BusinessError("하루 예산은 1,000원 이상이어야 해요");
  const sells = await sql`select exists(select 1 from vendor_item vi join item i on i.id = vi.item_id
    where vi.seller_id = ${sellerId} and i.product_id = ${productId} and vi.item_condition = 'NEW') as ok`;
  if (!sells[0].ok) throw new BusinessError("내가 파는 상품만 광고할 수 있어요");
  const keywords = parseKeywords(keywordsText);
  if (keywords.size === 0) throw new BusinessError("키워드를 하나 이상 입력해 주세요");
  await checkRelevant(productId, keywords.keys());
  const t = await now();
  const id = (await sql`insert into ad_campaign(seller_id, product_id, daily_budget, status, created_at)
    values (${sellerId}, ${productId}, ${dailyBudget}, 'ACTIVE', ${t}) returning id`)[0].id;
  for (const [kw, bid] of keywords) await sql`insert into ad_keyword(campaign_id, keyword, bid) values (${id}, ${kw}, ${bid})`;
  return id;
}

export async function setCampaignStatus(sellerId: number, campaignId: number, active: boolean) {
  const r = await sql`update ad_campaign set status = ${active ? "ACTIVE" : "PAUSED"} where id = ${campaignId} and seller_id = ${sellerId}`;
  if (r.count === 0) throw new BusinessError("내 캠페인이 아니에요");
}

export async function updateBudget(sellerId: number, campaignId: number, dailyBudget: number) {
  if (dailyBudget < MIN_BUDGET) throw new BusinessError("하루 예산은 1,000원 이상이어야 해요");
  const r = await sql`update ad_campaign set daily_budget = ${dailyBudget} where id = ${campaignId} and seller_id = ${sellerId}`;
  if (r.count === 0) throw new BusinessError("내 캠페인이 아니에요");
}

export async function updateBid(sellerId: number, keywordId: number, bid: number) {
  if (bid < MIN_BID || bid > MAX_BID) throw new BusinessError("입찰가는 100~10,000원이에요");
  const r = await sql`update ad_keyword k set bid = ${bid} from ad_campaign c where c.id = k.campaign_id and k.id = ${keywordId} and c.seller_id = ${sellerId}`;
  if (r.count === 0) throw new BusinessError("내 키워드가 아니에요");
}

export async function addKeywords(sellerId: number, campaignId: number, text: string) {
  const own = await sql`select product_id from ad_campaign where id = ${campaignId} and seller_id = ${sellerId}`;
  if (own.length === 0) throw new BusinessError("내 캠페인이 아니에요");
  const keywords = parseKeywords(text);
  await checkRelevant(own[0].product_id, keywords.keys());
  for (const [kw, bid] of keywords) {
    await sql`insert into ad_keyword(campaign_id, keyword, bid) values (${campaignId}, ${kw}, ${bid})
      on conflict (campaign_id, keyword) do update set bid = excluded.bid`;
  }
}

export async function removeKeyword(sellerId: number, keywordId: number) {
  await sql`delete from ad_keyword k using ad_campaign c where c.id = k.campaign_id and k.id = ${keywordId} and c.seller_id = ${sellerId}`;
}

export type AdStat = { impressions: number; clicks: number; cost: number; conversions: number; sales: number };
export const ctr = (s: AdStat) => (s.impressions === 0 ? 0 : (s.clicks * 100) / s.impressions);
export const roas = (s: AdStat) => (s.cost === 0 ? 0 : (s.sales * 100) / s.cost);

export async function campaigns(sellerId: number, days: number) {
  const d = await today();
  const from = addDays(d, -(days - 1));
  const kwRows = await sql`select k.campaign_id, k.id, k.keyword, k.bid,
      coalesce(sum(s.impressions),0)::int imp, coalesce(sum(s.clicks),0)::int clk, coalesce(sum(s.cost),0)::bigint cost,
      coalesce(sum(s.conversions),0)::int conv, coalesce(sum(s.sales),0)::bigint sales
    from ad_keyword k join ad_campaign c on c.id = k.campaign_id
    left join ad_stat_daily s on s.keyword_id = k.id and s.day >= ${from}
    where c.seller_id = ${sellerId} group by k.campaign_id, k.id, k.keyword, k.bid order by k.bid desc, k.id`;
  const kws = new Map<number, { id: number; keyword: string; bid: number; stat: AdStat }[]>();
  for (const r of kwRows) {
    if (!kws.has(r.campaign_id)) kws.set(r.campaign_id, []);
    kws.get(r.campaign_id)!.push({ id: r.id, keyword: r.keyword, bid: r.bid, stat: { impressions: r.imp, clicks: r.clk, cost: r.cost, conversions: r.conv, sales: r.sales } });
  }
  const rows = await sql`select c.id, c.product_id, p.name, c.daily_budget, c.status,
      coalesce((select sum(cost) from ad_stat_daily where campaign_id = c.id and day = ${d}), 0)::bigint as spent
    from ad_campaign c join product p on p.id = c.product_id where c.seller_id = ${sellerId} order by c.status, c.id desc`;
  return rows.map((r) => {
    const list = kws.get(r.id) ?? [];
    const sum = (f: keyof AdStat) => list.reduce((s, x) => s + x.stat[f], 0);
    return {
      id: r.id as number,
      productId: r.product_id as number,
      productName: r.name as string,
      dailyBudget: r.daily_budget as number,
      status: r.status as string,
      active: r.status === "ACTIVE",
      spentToday: r.spent as number,
      stat: { impressions: sum("impressions"), clicks: sum("clicks"), cost: sum("cost"), conversions: sum("conversions"), sales: sum("sales") },
      keywords: list,
    };
  });
}
