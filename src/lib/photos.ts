import "server-only";
import fs from "node:fs";
import path from "node:path";
import { sql } from "./db";

/**
 * 카테고리별 상품 사진 (Pixabay 무료 사진, Java ProductPhotos와 같은 규칙).
 * 상품 이미지 주소 /images/products/{id}/{n}.svg 는 그대로 두고, 카테고리에 사진이 있으면 그 사진을 쓴다.
 * 같은 카테고리 상품끼리 사진을 나눠 쓰므로 상품 id로 시작 사진을 바꿔 이웃 상품과 덜 겹치게 한다.
 */
type Folder = { slug: string; count: number };

let manifest: Map<string, Folder> | null = null;
const byProduct = new Map<number, Folder | null>();

function loadManifest(): Map<string, Folder> {
  if (manifest) return manifest;
  const map = new Map<string, Folder>();
  try {
    const file = path.join(process.cwd(), "public", "images", "catalog", "manifest.csv");
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).slice(1);
    for (const line of lines) {
      const c = line.split(",");
      if (c.length === 3) map.set(c[0], { slug: c[1], count: parseInt(c[2].trim(), 10) });
    }
  } catch {
    // 사진이 없으면 모두 그림(SVG)
  }
  manifest = map;
  return map;
}

export function photoNo(productId: number, index: number, count: number): number {
  return (((productId + index - 1) % count) + count) % count + 1;
}

/** 카테고리 이름으로 바로 사진 주소 (상품 정보를 이미 읽은 경우) */
export function photoUrlByCategory(productId: number, index: number, categoryName: string): string | null {
  const f = loadManifest().get(categoryName);
  return f ? `/images/catalog/${f.slug}/${photoNo(productId, index, f.count)}.jpg` : null;
}

async function folder(productId: number): Promise<Folder | null> {
  const m = loadManifest();
  if (m.size === 0) return null;
  if (byProduct.has(productId)) return byProduct.get(productId)!;
  const rows = await sql`select c.name from product p join category c on c.id = p.category_id where p.id = ${productId}`;
  if (rows.length === 0) return null; // 아직 없는 상품은 기억하지 않는다
  const f = m.get(rows[0].name) ?? null;
  byProduct.set(productId, f);
  return f;
}

/** 상품의 n번째(1부터) 이미지 사진 주소. 사진이 없는 카테고리면 null */
export async function photoUrl(productId: number, index: number): Promise<string | null> {
  const f = await folder(productId);
  return f ? `/images/catalog/${f.slug}/${photoNo(productId, index, f.count)}.jpg` : null;
}

/** 여러 상품의 사진 주소를 한 번에 (목록 화면용) */
export async function photoUrls(productIds: number[], index = 1): Promise<Map<number, string | null>> {
  const m = loadManifest();
  const out = new Map<number, string | null>();
  const missing = productIds.filter((id) => !byProduct.has(id));
  if (missing.length > 0 && m.size > 0) {
    const rows = await sql`select p.id, c.name from product p join category c on c.id = p.category_id where p.id in ${sql(missing)}`;
    for (const r of rows) byProduct.set(r.id, m.get(r.name) ?? null);
  }
  for (const id of productIds) {
    const f = byProduct.get(id);
    out.set(id, f ? `/images/catalog/${f.slug}/${photoNo(id, index, f.count)}.jpg` : null);
  }
  return out;
}
