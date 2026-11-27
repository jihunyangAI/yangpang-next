import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { arrivalLabel, DELIVERY_LABEL, type DeliveryType } from "./delivery";
import { photoUrlByCategory } from "./photos";
import { categoryTree } from "./categories";

/** 상품 카드 (Java ProductCard) — 목록·홈·검색·추천 등 모든 상품 목록에서 같이 쓴다 */
export type ProductCard = {
  productId: number;
  name: string;
  imageUrl: string;
  salePrice: number;
  listPrice: number;
  discountRate: number;
  plusPrice: number | null;
  deliveryType: DeliveryType;
  deliveryLabel: string;
  arrivalText: string;
  rating: number;
  reviewCount: number;
  soldOut: boolean;
  adult: boolean;
};

/** 카드에 필요한 상품 열 (product p + category c) */
export const CARD_COLUMNS = sql`p.id, p.name, p.rep_sale_price, p.rep_list_price, p.rep_plus_price, p.rep_delivery_type,
  p.rating_avg, p.review_count, p.sold_out, p.adult, c.name as category_name`;

export function discountRate(list: number, sale: number): number {
  if (list <= 0 || sale >= list) return 0;
  return Math.trunc(((list - sale) * 100) / list);
}

/** 상품 이미지 주소: 카테고리 사진이 있으면 그 사진, 없으면 그림 주소 */
export function productImage(productId: number, index: number, categoryName: string | null | undefined): string {
  return (categoryName && photoUrlByCategory(productId, index, categoryName)) || `/images/products/${productId}/${index}.svg`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toCard(r: any, at: Date): ProductCard | null {
  if (!r.rep_delivery_type) return null; // 판매 오퍼가 없는 상품
  return {
    productId: r.id,
    name: r.name,
    imageUrl: productImage(r.id, 1, r.category_name),
    salePrice: r.rep_sale_price,
    listPrice: r.rep_list_price,
    discountRate: discountRate(r.rep_list_price, r.rep_sale_price),
    plusPrice: r.rep_plus_price,
    deliveryType: r.rep_delivery_type,
    deliveryLabel: DELIVERY_LABEL[r.rep_delivery_type as DeliveryType],
    arrivalText: arrivalLabel(r.rep_delivery_type, at),
    rating: Number(r.rating_avg),
    reviewCount: r.review_count,
    soldOut: r.sold_out,
    adult: r.adult,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function toCards(rows: readonly any[]): Promise<ProductCard[]> {
  const at = await now();
  return rows.map((r) => toCard(r, at)).filter((c): c is ProductCard => c != null);
}

/** id 순서를 지키며 상품 카드로 (없는 상품·판매 오퍼 없는 상품은 뺀다) */
export async function cardsByIds(ids: number[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const rows = await sql`select ${CARD_COLUMNS} from product p join category c on c.id = p.category_id where p.id in ${sql(ids)}`;
  const byId = new Map(rows.map((r) => [r.id, r]));
  return toCards(ids.map((id) => byId.get(id)).filter(Boolean));
}

export async function bestSellers(size: number): Promise<ProductCard[]> {
  const rows = await sql`select ${CARD_COLUMNS} from product p join category c on c.id = p.category_id
    where p.status = 'ON_SALE' order by p.sales_count desc limit ${size}`;
  return toCards(rows);
}

// ---------------------------------------------------------------- 검색

export const SORTS = [
  ["RANKING", "양팡 랭킹순"],
  ["PRICE_ASC", "낮은가격순"],
  ["PRICE_DESC", "높은가격순"],
  ["SALES", "판매량순"],
  ["LATEST", "최신순"],
  ["REVIEWS", "리뷰 많은순"],
] as const;
export type Sort = (typeof SORTS)[number][0];

export function parseSort(v: string | null | undefined): Sort {
  const s = (v ?? "").toUpperCase();
  return (SORTS.find(([k]) => k === s)?.[0] ?? "RANKING") as Sort;
}

export type SearchCondition = {
  categoryIds?: number[];
  keyword?: string | null;
  deliveryTypes?: string[];
  brandIds?: number[];
  minPrice?: number | null;
  maxPrice?: number | null;
  minRating?: number | null;
  excludeSoldOut?: boolean;
};

// ---- 동의어·오타 교정 (Java는 Meilisearch가 하던 일) ----
type Vocab = { synonyms: string[][]; words: Set<string>; at: number };
let vocab: Vocab | null = null;

async function loadVocab(): Promise<Vocab> {
  if (vocab && Date.now() - vocab.at < 120_000) return vocab;
  const syn = await sql`select words from search_synonym order by id`;
  const synonyms = syn
    .map((r) => [...new Set((r.words as string).split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))])
    .filter((g) => g.length >= 2);
  const words = new Set<string>();
  const names = await sql`select p.name, b.name as brand from product p left join brand b on b.id = p.brand_id where p.status = 'ON_SALE'`;
  for (const r of names) {
    for (const w of `${r.name} ${r.brand ?? ""}`.toLowerCase().split(/[\s/()[\],·]+/)) if (w.length >= 2) words.add(w);
  }
  for (const c of (await categoryTree()).byId.values()) for (const w of c.name.toLowerCase().split(/[\s/·,]+/)) if (w.length >= 2) words.add(w);
  vocab = { synonyms, words, at: Date.now() };
  return vocab;
}

export function invalidateSearchVocab() {
  vocab = null;
}

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
      rowMin = Math.min(rowMin, prev[j]);
    }
    if (rowMin > max) return max + 1;
  }
  return prev[b.length];
}

/** 검색어 한 단어 → 같은 뜻 단어들 (동의어 + 오타 교정: 3글자부터 1개, 7글자부터 2개) */
async function variants(token: string): Promise<string[]> {
  const v = await loadVocab();
  const out = new Set([token]);
  for (const g of v.synonyms) if (g.includes(token)) g.forEach((w) => out.add(w));
  const allowed = token.length >= 7 ? 2 : token.length >= 3 ? 1 : 0;
  const known = [...v.words].some((w) => w.includes(token));
  if (allowed > 0 && !known) {
    for (const w of v.words) {
      // 단어 전체 또는 같은 길이의 앞부분과 비교 (예: 청소가 → 청소기)
      if (editDistance(token, w, allowed) <= allowed || (w.length > token.length && editDistance(token, w.slice(0, token.length), allowed) <= allowed)) {
        out.add(w.length > token.length + 2 ? w.slice(0, token.length) : w);
      }
    }
  }
  return [...out];
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (m) => "\\" + m);
}

/** 상품 검색 조건 → SQL where (product p, brand b, category c 별칭 기준) */
async function whereOf(cond: SearchCondition, withBrand = true) {
  const parts = [sql`p.status = 'ON_SALE'`];
  if (cond.categoryIds && cond.categoryIds.length > 0) parts.push(sql`p.category_id in ${sql(cond.categoryIds)}`);
  const tokens = (cond.keyword ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const tree = tokens.length > 0 ? await categoryTree() : null;
  for (const t of tokens) {
    const vs = await variants(t);
    const ors = vs.map((w) => {
      const like = "%" + escapeLike(w) + "%";
      // 카테고리 경로(대·중·소분류 이름) 중 하나에 단어가 들어 있는 카테고리
      const catIds: number[] = [];
      for (const node of tree!.byId.values()) {
        let n: typeof node | undefined = node;
        while (n) {
          if (n.name.toLowerCase().includes(w)) {
            catIds.push(node.id);
            break;
          }
          n = n.parentId == null ? undefined : tree!.byId.get(n.parentId);
        }
      }
      const catPart = catIds.length > 0 ? sql` or p.category_id in ${sql(catIds)}` : sql``;
      return sql`(lower(p.name) like ${like} or lower(coalesce(b.name, '')) like ${like}${catPart})`;
    });
    parts.push(sql`(${ors.reduce((a, b) => sql`${a} or ${b}`)})`);
  }
  if (cond.deliveryTypes && cond.deliveryTypes.length > 0) parts.push(sql`p.rep_delivery_type in ${sql(cond.deliveryTypes)}`);
  if (withBrand && cond.brandIds && cond.brandIds.length > 0) parts.push(sql`p.brand_id in ${sql(cond.brandIds)}`);
  if (cond.minPrice != null) parts.push(sql`p.rep_sale_price >= ${cond.minPrice}`);
  if (cond.maxPrice != null) parts.push(sql`p.rep_sale_price <= ${cond.maxPrice}`);
  if (cond.minRating != null) parts.push(sql`p.rating_avg >= ${cond.minRating}`);
  if (cond.excludeSoldOut) parts.push(sql`not p.sold_out`);
  return { where: parts.reduce((a, b) => sql`${a} and ${b}`), tokens };
}

function orderOf(sort: Sort, tokens: string[]) {
  switch (sort) {
    case "PRICE_ASC":
      return sql`p.rep_sale_price asc, p.id asc`;
    case "PRICE_DESC":
      return sql`p.rep_sale_price desc, p.id asc`;
    case "SALES":
      return sql`p.sales_count desc, p.id asc`;
    case "LATEST":
      return sql`p.created_at desc, p.id desc`;
    case "REVIEWS":
      return sql`p.review_count desc, p.id asc`;
    default: {
      // 랭킹순: 검색어가 있으면 상품명에 모든 단어가 들어간 상품을 먼저 (관련도), 그다음 양팡 랭킹 점수
      if (tokens.length === 0) return sql`p.sold_out asc, p.ranking_score desc, p.sales_count desc, p.id asc`;
      const nameHit = tokens.map((t) => sql`(lower(p.name) like ${"%" + escapeLike(t) + "%"})::int`).reduce((a, b) => sql`${a} + ${b}`);
      return sql`p.sold_out asc, ${nameHit} desc, p.ranking_score desc, p.sales_count desc, p.id asc`;
    }
  }
}

export type SearchPage = { cards: ProductCard[]; total: number; page: number; size: number; totalPages: number };

export async function searchProducts(cond: SearchCondition, sort: Sort, page: number, size: number): Promise<SearchPage> {
  const { where, tokens } = await whereOf(cond);
  const offset = (page - 1) * size;
  const [rows, count] = await Promise.all([
    sql`select ${CARD_COLUMNS} from product p join category c on c.id = p.category_id left join brand b on b.id = p.brand_id
        where ${where} order by ${orderOf(sort, tokens)} offset ${offset} limit ${size}`,
    sql`select count(*)::int as n from product p join category c on c.id = p.category_id left join brand b on b.id = p.brand_id where ${where}`,
  ]);
  const total = count[0].n as number;
  return { cards: await toCards(rows), total, page, size, totalPages: Math.ceil(total / size) };
}

export type BrandFacet = { brandId: number; name: string; count: number };

/** 현재 조건(브랜드 필터 제외)에서 브랜드별 상품 수 */
export async function brandFacets(cond: SearchCondition, limit: number): Promise<BrandFacet[]> {
  const { where } = await whereOf(cond, false);
  const rows = await sql`select b.id, b.name, count(*)::int as n from product p join brand b on b.id = p.brand_id
    join category c on c.id = p.category_id where ${where} group by b.id, b.name order by n desc, b.name asc limit ${limit}`;
  return rows.map((r) => ({ brandId: r.id, name: r.name, count: r.n }));
}

/** 페이지 번호 목록 (현재 페이지 주변 최대 10개) */
export function pageNumbers(current: number, totalPages: number): number[] {
  const total = Math.max(totalPages, 1);
  const start = Math.max(1, Math.min(current - 4, total - 9));
  const end = Math.min(total, start + 9);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}
