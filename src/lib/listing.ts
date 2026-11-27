import "server-only";
import { parseSort, SORTS, type Sort, type SearchCondition, searchProducts, brandFacets, pageNumbers, type ProductCard } from "./catalog";
import { matchAds, recordImpressions, clickUrl } from "./ads";
import { cardsByIds } from "./catalog";

/**
 * 목록 화면의 URL 상태 (Java ListingQuery): 검색어·필터·정렬·페이지.
 * 필터 링크를 이 객체로 만들어 URL에 상태가 남는다 (뒤로가기·공유).
 */
export const PAGE_SIZE = 40;
export const PRICE_RANGES: { label: string; min: number | null; max: number | null }[] = [
  { label: "1만원 이하", min: null, max: 10_000 },
  { label: "1~3만원", min: 10_000, max: 30_000 },
  { label: "3~5만원", min: 30_000, max: 50_000 },
  { label: "5~10만원", min: 50_000, max: 100_000 },
  { label: "10만원 이상", min: 100_000, max: null },
];
export const DELIVERY_FILTERS = ["YANGPANG", "FRESH", "FULFILLMENT", "SELLER"] as const;
const DELIVERY_ORDER = ["YANGPANG", "FRESH", "FULFILLMENT", "SELLER", "GLOBAL", "INSTALL"];

export type ListingQuery = {
  basePath: string;
  q: string | null;
  categoryId: number | null;
  sort: Sort;
  delivery: string[];
  brand: number[];
  minPrice: number | null;
  maxPrice: number | null;
  rating: number | null;
  excludeSoldOut: boolean;
  page: number;
};

type SP = Record<string, string | string[] | undefined>;
const all = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const numOrNull = (v: string | undefined) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export function parseListing(basePath: string, sp: SP, categoryId: number | null = null): ListingQuery {
  const q = one(sp.q)?.trim() || null;
  const page = Math.max(1, parseInt(one(sp.page) ?? "1", 10) || 1);
  const delivery = [...new Set(all(sp.delivery).flatMap((d) => d.split(",")).filter((d) => DELIVERY_ORDER.includes(d)))].sort(
    (a, b) => DELIVERY_ORDER.indexOf(a) - DELIVERY_ORDER.indexOf(b),
  );
  const brand = [...new Set(all(sp.brand).flatMap((b) => b.split(",")).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
  return {
    basePath,
    q,
    categoryId: categoryId ?? numOrNull(one(sp.categoryId)),
    sort: parseSort(one(sp.sort)),
    delivery,
    brand,
    minPrice: numOrNull(one(sp.minPrice)),
    maxPrice: numOrNull(one(sp.maxPrice)),
    rating: numOrNull(one(sp.rating)),
    excludeSoldOut: one(sp.excludeSoldOut) === "true",
    page,
  };
}

export const hasFilters = (q: ListingQuery) =>
  q.delivery.length > 0 || q.brand.length > 0 || q.minPrice != null || q.maxPrice != null || q.rating != null || q.excludeSoldOut;

export function listingUrl(q: ListingQuery, patch: Partial<ListingQuery> = {}): string {
  const x = { ...q, ...patch };
  const p = new URLSearchParams();
  if (x.q != null) p.append("q", x.q);
  if (x.categoryId != null && x.basePath.startsWith("/search")) p.append("categoryId", String(x.categoryId));
  if (x.sort !== "RANKING") p.append("sort", x.sort.toLowerCase());
  x.delivery.forEach((d) => p.append("delivery", d));
  x.brand.forEach((b) => p.append("brand", String(b)));
  if (x.minPrice != null) p.append("minPrice", String(x.minPrice));
  if (x.maxPrice != null) p.append("maxPrice", String(x.maxPrice));
  if (x.rating != null) p.append("rating", String(x.rating));
  if (x.excludeSoldOut) p.append("excludeSoldOut", "true");
  if (x.page > 1) p.append("page", String(x.page));
  const s = p.toString();
  return x.basePath + (s ? "?" + s : "");
}

export const withSort = (q: ListingQuery, s: Sort) => listingUrl(q, { sort: s, page: 1 });
export const toggleDelivery = (q: ListingQuery, t: string) =>
  listingUrl(q, { delivery: (q.delivery.includes(t) ? q.delivery.filter((d) => d !== t) : [...q.delivery, t]).sort((a, b) => DELIVERY_ORDER.indexOf(a) - DELIVERY_ORDER.indexOf(b)), page: 1 });
export const toggleBrand = (q: ListingQuery, id: number) =>
  listingUrl(q, { brand: (q.brand.includes(id) ? q.brand.filter((b) => b !== id) : [...q.brand, id]).sort((a, b) => a - b), page: 1 });
export const withPrice = (q: ListingQuery, min: number | null, max: number | null) => listingUrl(q, { minPrice: min, maxPrice: max, page: 1 });
export const isPrice = (q: ListingQuery, min: number | null, max: number | null) => q.minPrice === min && q.maxPrice === max;
export const toggleRating = (q: ListingQuery, r: number) => listingUrl(q, { rating: q.rating === r ? null : r, page: 1 });
export const toggleSoldOut = (q: ListingQuery) => listingUrl(q, { excludeSoldOut: !q.excludeSoldOut, page: 1 });
export const withPage = (q: ListingQuery, p: number) => listingUrl(q, { page: p });
export const clearFilters = (q: ListingQuery) =>
  listingUrl(q, { delivery: [], brand: [], minPrice: null, maxPrice: null, rating: null, excludeSoldOut: false, page: 1 });

export function toCondition(q: ListingQuery, categoryIds: number[]): SearchCondition {
  return {
    categoryIds,
    keyword: q.q,
    deliveryTypes: q.delivery,
    brandIds: q.brand,
    minPrice: q.minPrice,
    maxPrice: q.maxPrice,
    minRating: q.rating,
    excludeSoldOut: q.excludeSoldOut,
  };
}

export type Slot = { card: ProductCard; href: string; ad: boolean };

/** 검색 광고를 섞는다 (첫 페이지만): 1·2번째 칸, 그 뒤 일반 상품 10개마다 1개 */
export async function slots(cards: ProductCard[], keyword: string | null): Promise<Slot[]> {
  const winners = keyword == null || cards.length === 0 ? [] : await matchAds(keyword, 2 + Math.floor((cards.length - 1) / 10));
  const adCards = new Map((await cardsByIds(winners.map((w) => w.productId))).map((c) => [c.productId, c]));
  const ads: Slot[] = [];
  const shown = [];
  for (const w of winners) {
    const c = adCards.get(w.productId);
    if (!c) continue;
    ads.push({ card: c, href: await clickUrl(w), ad: true });
    shown.push(w);
  }
  if (shown.length > 0) await recordImpressions(shown);
  const out: Slot[] = [];
  let next = 0;
  cards.forEach((c, i) => {
    if (i === 0) while (next < Math.min(2, ads.length)) out.push(ads[next++]);
    else if (i % 10 === 0 && next < ads.length) out.push(ads[next++]);
    out.push({ card: c, href: `/products/${c.productId}`, ad: false });
  });
  return out;
}

export async function runListing(q: ListingQuery, categoryIds: number[]) {
  const cond = toCondition(q, categoryIds);
  const result = await searchProducts(cond, q.sort, q.page, PAGE_SIZE);
  const s = await slots(result.cards, cond.keyword != null && q.page === 1 ? q.q : null);
  return { cond, result, slots: s };
}

export { SORTS, brandFacets, pageNumbers };
