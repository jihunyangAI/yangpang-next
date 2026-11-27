import "server-only";
import { sql } from "./db";
import { photoUrls } from "./photos";

/**
 * 배너·기획전·카테고리·브랜드·전문관 머리에 붙일 사진 (Java Visuals).
 * 연결된 실제 상품의 사진을 쓴다. 같은 사진은 겹치지 않게, 19세 이상 상품은 빼고, 10분 동안 기억한다.
 */
const TTL = 10 * 60_000;
const cache = new Map<string, { urls: string[]; at: number }>();

export async function forLink(link: string | null | undefined, n: number): Promise<string[]> {
  const path = (link ?? "").split("?")[0];
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/events\/([\w-]+)/))) return exhibitionBySlug(m[1], n);
  if ((m = path.match(/^\/category\/(\d+)/))) return categoryPhotos(Number(m[1]), n);
  if ((m = path.match(/^\/brands\/(\d+)/))) return brandPhotos(Number(m[1]), n);
  switch (path) {
    case "/plus":
      return pick("plus", sql`exists (select 1 from item i join vendor_item vi on vi.item_id = i.id where i.product_id = p.id and vi.plus_price is not null)`, n);
    case "/deals":
      return pick("deals", sql`exists (select 1 from deal d join vendor_item vi on vi.id = d.vendor_item_id join item i on i.id = vi.item_id where i.product_id = p.id and now() between d.starts_at and d.ends_at)`, n);
    case "/fresh":
      return pick("fresh", sql`p.rep_delivery_type = 'FRESH'`, n);
    case "/global":
      return pick("global", sql`p.rep_delivery_type = 'GLOBAL'`, n);
    case "/refurb":
      return pick("refurb", sql`exists (select 1 from item i join vendor_item vi on vi.item_id = i.id where i.product_id = p.id and vi.item_condition <> 'NEW')`, n);
    default:
      return pick("popular", sql`true`, n);
  }
}

/** 대분류 대표 사진 한 장 (그 분류에서 가장 많이 팔린 상품) */
export async function categoryVisual(topId: number): Promise<string | null> {
  return (await categoryPhotos(topId, 1))[0] ?? null;
}

export function categoryPhotos(categoryId: number, n: number) {
  return pick(`cat:${categoryId}`, sql`p.category_id in (select id from category_tree where top_id = ${categoryId} or mid_id = ${categoryId} or id = ${categoryId})`, n);
}

export function brandPhotos(brandId: number, n: number) {
  return pick(`brand:${brandId}`, sql`p.brand_id = ${brandId}`, n);
}

export function exhibitionPhotos(exhibitionId: number, n: number) {
  return pick(`ex:${exhibitionId}`, sql`p.id in (select product_id from exhibition_product where exhibition_id = ${exhibitionId})`, n);
}

async function exhibitionBySlug(slug: string, n: number) {
  const rows = await sql`select id from exhibition where slug = ${slug}`;
  return rows.length === 0 ? pick("popular", sql`true`, n) : exhibitionPhotos(rows[0].id, n);
}

async function pick(key: string, where: ReturnType<typeof sql>, n: number): Promise<string[]> {
  const cacheKey = `${key}#${n}`;
  const c = cache.get(cacheKey);
  if (c && Date.now() - c.at < TTL) return c.urls;
  const ids = (await sql`select p.id from product p where p.status = 'ON_SALE' and not p.adult and (${where})
    order by p.sales_count desc, p.id limit ${n * 8}`).map((r) => r.id as number);
  const photos = await photoUrls(ids);
  const urls: string[] = [];
  const fallback: string[] = [];
  for (const id of ids) {
    const p = photos.get(id);
    if (p) {
      if (!urls.includes(p)) urls.push(p);
    } else fallback.push(`/images/products/${id}/1.svg`);
    if (urls.length >= n) break;
  }
  for (const f of fallback) {
    if (urls.length >= n) break;
    urls.push(f);
  }
  cache.set(cacheKey, { urls, at: Date.now() });
  return urls;
}
