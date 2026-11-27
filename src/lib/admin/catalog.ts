import "server-only";
import { sql, type Db } from "../db";
import { BusinessError } from "../flash";
import { categoryAncestors, categoryTree, type CatNode } from "../categories";
import { refreshProducts } from "../product-summary";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/** 관리자 상품 관리 (Java AdminProductController + CatalogAdminService) */

export const PRODUCT_STATUSES = ["ON_SALE", "STOPPED"] as const;
export const isProductStatus = (s: unknown): s is (typeof PRODUCT_STATUSES)[number] => typeof s === "string" && (PRODUCT_STATUSES as readonly string[]).includes(s);

/** 소분류 선택지: "대분류 > 중분류 > 소분류" (Java AdminProductController.leaves, 셀러센터에서도 사용) */
export async function categoryLeaves(): Promise<{ id: number; path: string }[]> {
  const out: { id: number; path: string }[] = [];
  const collect = (n: CatNode, path: string) => {
    if (n.children.length === 0) out.push({ id: n.id, path });
    else for (const c of n.children) collect(c, `${path} > ${c.name}`);
  };
  for (const top of (await categoryTree()).roots) collect(top, top.name);
  return out;
}

/** 관리자 상품 목록: 판매중지 포함, 상품명·브랜드·id 검색, 30개씩 (Java ProductSearchRepository.adminSearch) */
export async function adminProducts(q: string | null, status: string | null, page: number) {
  const size = 30;
  const k = q?.trim().toLowerCase() ?? "";
  const conds = [sql`true`];
  if (status) conds.push(sql`p.status = ${status}`);
  if (k) {
    const like = "%" + k + "%";
    conds.push(/^\d+$/.test(k) ? sql`(lower(p.name) like ${like} or lower(b.name) like ${like} or p.id = ${Number(k)})` : sql`(lower(p.name) like ${like} or lower(b.name) like ${like})`);
  }
  const where = conds.reduce((a, c) => sql`${a} and ${c}`);
  const [rows, count] = await Promise.all([
    sql`select p.id, p.name, p.status, p.sold_out, p.sales_count, p.rep_sale_price, p.rep_delivery_type, b.name brand_name, c.name category_name
        from product p left join brand b on b.id = p.brand_id join category c on c.id = p.category_id
        where ${where} order by p.id desc offset ${page * size} limit ${size}`,
    sql`select count(*)::int n from product p left join brand b on b.id = p.brand_id where ${where}`,
  ]);
  const total = count[0].n as number;
  return { products: rows, total, totalPages: Math.ceil(total / size) };
}

/** 관리자 상품 상세: 옵션별 판매 오퍼 전부 */
export async function adminProduct(id: number) {
  const p = (await sql`select * from product where id = ${id}`)[0];
  if (!p) return null;
  const offers = await sql`select vi.*, i.option1_value, i.option2_value, s.name seller_name
    from item i join vendor_item vi on vi.item_id = i.id join seller s on s.id = vi.seller_id
    where i.product_id = ${id} order by i.sort_order, i.id, vi.id`;
  return {
    p,
    offers: offers.map((v): Row & { optionText: string | null } => ({
      ...v,
      optionText: v.option1_value == null ? null : v.option2_value == null ? (v.option1_value as string) : `${v.option1_value} / ${v.option2_value}`,
    })),
  };
}

// ------------------------------------------------------------------ 등록·수정

export type CreateProduct = {
  categoryId: number | null;
  brandName: string | null;
  name: string;
  descriptionHtml: string;
  option1Name: string | null;
  option1Values: string | null;
  option2Name: string | null;
  option2Values: string | null;
  listPrice: number;
  salePrice: number;
  stock: number;
  deliveryType: string;
};

const blank = (s: string | null | undefined) => s == null || s.trim() === "";

function validatePrice(listPrice: number, salePrice: number, stock: number) {
  if (!(salePrice > 0)) throw new BusinessError("판매가는 0원보다 커야 합니다");
  if (listPrice < salePrice) throw new BusinessError("정가는 판매가보다 작을 수 없습니다");
  if (stock < 0) throw new BusinessError("재고는 0 이상이어야 합니다");
}

/** "블랙, 화이트" → [블랙, 화이트]. 비어 있으면 [""] (옵션 없음) */
function split(csv: string | null): string[] {
  if (blank(csv)) return [""];
  const values = [...new Set(csv!.split(",").map((s) => s.trim()).filter((s) => s !== ""))];
  if (values.length === 0) return [""];
  if (values.length > 20) throw new BusinessError("옵션 값은 20개까지 입력할 수 있습니다");
  return values;
}

/** 카테고리 필수 속성 (대분류~소분류에 정의된 것 모두, Java attributesOf) */
export async function attributesOf(categoryId: number): Promise<{ name: string; required: boolean; options: string[] }[]> {
  const path = (await categoryAncestors()).get(categoryId);
  if (!path || path.size === 0) return [];
  const rows = await sql`select a.name, a.required, a.options from category_attribute a join category c on c.id = a.category_id
    where a.category_id in ${sql([...path])} order by c.depth, a.sort_order, a.id`;
  return rows.map((r) => ({ name: r.name, required: r.required, options: r.options == null ? [] : String(r.options).split(",").map((s) => s.trim()) }));
}

/**
 * 상품 등록 공통 (Java CatalogAdminService.createProduct).
 * 옵션 조합마다 같은 가격·재고로 판매 오퍼를 만들고, 가짜 이미지 3장을 붙인 뒤 위너·요약을 다시 계산한다.
 */
export async function createProduct(sellerId: number, c: CreateProduct, attributes: Record<string, string>, enforceAttributes: boolean): Promise<number> {
  const cat = c.categoryId == null ? null : (await sql`select id from category where id = ${c.categoryId}`)[0];
  if (!cat) throw new BusinessError("카테고리를 선택해 주세요");
  if ((await sql`select 1 from category where parent_id = ${c.categoryId} limit 1`).length > 0) {
    throw new BusinessError("가장 아래 단계(소분류) 카테고리를 선택해 주세요");
  }
  if (blank(c.name)) throw new BusinessError("상품명을 입력해 주세요");
  validatePrice(c.listPrice, c.salePrice, c.stock);
  const attrs: [string, string][] = [];
  for (const a of await attributesOf(c.categoryId!)) {
    const v = (attributes[a.name] ?? "").trim();
    if (v === "") {
      if (a.required && enforceAttributes) throw new BusinessError(`필수 속성 [${a.name}]을(를) 입력해 주세요`);
      continue;
    }
    if (a.options.length > 0 && !a.options.includes(v)) throw new BusinessError(`[${a.name}]은(는) ${a.options.join(", ")} 중에서 골라 주세요`);
    attrs.push([a.name, v.length > 100 ? v.slice(0, 100) : v]);
  }
  const values1 = split(c.option1Values);
  const values2 = split(c.option2Values);
  if ((values1.length > 1 || values1[0] !== "") && blank(c.option1Name)) throw new BusinessError("첫째 옵션 이름을 입력해 주세요 (예: 색상)");
  if (values2[0] !== "" && (blank(c.option2Name) || values1[0] === "")) throw new BusinessError("둘째 옵션은 첫째 옵션이 있을 때만 쓸 수 있습니다");

  const productId = await sql.begin(async (tx) => {
    const db = tx as unknown as Db;
    let brandId: number | null = null;
    let brandName = "양팡";
    if (!blank(c.brandName)) {
      brandName = c.brandName!.trim();
      const found = (await db`select id from brand where name = ${brandName} order by id limit 1`)[0];
      brandId = found ? found.id : (await db`insert into brand(name) values (${brandName}) returning id`)[0].id;
    }
    const notice = JSON.stringify({ 제조사: brandName.replaceAll('"', ""), 원산지: "국내산", 품질보증기준: "관련 법 및 소비자분쟁해결기준에 따름" });
    const [p] = await db`insert into product(category_id, brand_id, name, option1_name, option2_name, description_html, notice_info, rating_avg, status)
      values (${c.categoryId}, ${brandId}, ${c.name.trim()}, ${values1[0] === "" ? null : c.option1Name!.trim()},
              ${values2[0] === "" ? null : c.option2Name!.trim()}, ${c.descriptionHtml}, ${notice}, 0, 'ON_SALE') returning id`;
    let sort = 0;
    for (const v1 of values1) {
      for (const v2 of values2) {
        const [item] = await db`insert into item(product_id, option1_value, option2_value, barcode, sort_order)
          values (${p.id}, ${v1 === "" ? null : v1}, ${v2 === "" ? null : v2}, null, ${sort++}) returning id`;
        await db`insert into vendor_item(item_id, seller_id, list_price, sale_price, stock, delivery_type, max_per_order, is_winner, status)
          values (${item.id}, ${sellerId}, ${c.listPrice}, ${c.salePrice}, ${c.stock}, ${c.deliveryType}, ${c.deliveryType === "FRESH" ? 10 : 99}, true, 'ON_SALE')`;
      }
    }
    for (let n = 1; n <= 3; n++) await db`insert into product_image(product_id, url, sort_order) values (${p.id}, ${`/images/products/${p.id}/${n}.svg`}, ${n - 1})`;
    for (const [k, v] of attrs) await db`insert into product_attribute(product_id, name, value) values (${p.id}, ${k}, ${v})`;
    await refreshProducts([p.id], db);
    return p.id as number;
  });
  return productId;
}

/** 관리자 직매입 등록 (운영자는 필수 속성 검사 생략) */
export async function createDirectProduct(c: CreateProduct): Promise<number> {
  if (c.deliveryType !== "YANGPANG" && c.deliveryType !== "FRESH") throw new BusinessError("직매입 상품은 양팡배송 또는 양팡프레시만 선택할 수 있습니다");
  const direct = (await sql`select id from seller where seller_type = 'DIRECT' order by id limit 1`)[0];
  if (!direct) throw new BusinessError("양팡 직매입 판매자가 없습니다");
  return createProduct(direct.id, c, {}, false);
}

export async function updateProduct(productId: number, name: string, categoryId: number, status: string) {
  if (!(await sql`select 1 from product where id = ${productId}`).length) throw new BusinessError("상품이 없습니다");
  if (!(await sql`select 1 from category where id = ${categoryId}`).length) throw new BusinessError("카테고리가 없습니다");
  if (blank(name)) throw new BusinessError("상품명을 입력해 주세요");
  if (!isProductStatus(status)) throw new BusinessError("상태를 골라 주세요");
  await sql`update product set name = ${name.trim()}, category_id = ${categoryId}, status = ${status}, updated_at = now() where id = ${productId}`;
}

export async function updateVendorItem(vendorItemId: number, listPrice: number, salePrice: number, stock: number, status: string) {
  validatePrice(listPrice, salePrice, stock);
  if (!isProductStatus(status)) throw new BusinessError("상태를 골라 주세요");
  const r = await sql`update vendor_item vi set list_price = ${listPrice}, sale_price = ${salePrice}, stock = ${stock}, status = ${status}, updated_at = now()
    from item i where i.id = vi.item_id and vi.id = ${vendorItemId} returning i.product_id`;
  if (r.length === 0) throw new BusinessError("판매 오퍼가 없습니다");
  await refreshProducts([r[0].product_id]);
}

/** 관리자 입력 설명은 HTML을 허용하지 않고 문단으로만 바꾼다 (스크립트 삽입 방지, Java textToHtml) */
export function textToHtml(text: string | null): string {
  if (text == null || text.trim() === "") return "<p>연구용 데모 상품입니다.</p>";
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const paras = text.trim().split(/\r?\n\s*\r?\n/).map((p) => `<p>${esc(p.trim()).replace(/\r?\n/g, "<br>")}</p>`);
  return `<section class="space-y-3">${paras.join("")}</section>`;
}
