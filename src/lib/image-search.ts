import "server-only";
import { sql } from "./db";
import { BINS, binColor, similarity, topBins } from "./color-histogram";
import { hex, nearestColorName } from "./colors";

/**
 * 이미지 검색 (Java ImageSearchService). 상품 이미지 색 분포는 product_image_feature에 미리 계산돼 있다.
 * 비슷한 순, 같은 점수면 양팡 랭킹 점수 높은 순.
 */
type Entry = { productId: number; hist: number[]; ranking: number };
let cache: { entries: Entry[]; at: number } | null = null;

async function entries(): Promise<Entry[]> {
  if (cache && Date.now() - cache.at < 300_000) return cache.entries;
  const rows = await sql`select f.product_id, f.hist, coalesce(p.ranking_score, 0)::float8 as ranking
    from product_image_feature f join product p on p.id = f.product_id where p.status = 'ON_SALE' and not p.sold_out`;
  const list = rows.map((r) => {
    const arr = (r.hist as (number | string)[]) ?? [];
    return { productId: r.product_id as number, hist: Array.from({ length: BINS }, (_, i) => Number(arr[i] ?? 0)), ranking: Number(r.ranking) };
  });
  cache = { entries: list, at: Date.now() };
  return list;
}

export async function imageSearch(query: number[], limit: number, minScore: number) {
  return (await entries())
    .map((e) => ({ e, score: similarity(query, e.hist) }))
    .filter((x) => x.score >= minScore)
    .sort((a, b) => b.score - a.score || b.e.ranking - a.e.ranking)
    .slice(0, limit)
    .map((x) => ({ productId: x.e.productId, score: x.score }));
}

/** 찾는 사진의 주요 색 (최대 4개, 4% 이상) */
export function queryColors(query: number[]) {
  return topBins(query, 4, 0.04).map((b) => {
    const c = binColor(b);
    return { hex: hex(c), name: nearestColorName(c), percent: Math.round(query[b] * 100) };
  });
}
