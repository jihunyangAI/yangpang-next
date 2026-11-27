import "server-only";
import { sql, type Db } from "../db";
import { BusinessError } from "../flash";
import { categoryAncestors, categoryRoots, findCategory, type CatNode } from "../categories";
import { refreshProducts } from "../product-summary";

/**
 * 상품 등록·판매 오퍼 관리 (Java CatalogAdminService 중 판매자·공통 부분).
 * createProduct는 관리자 직매입 등록에서도 쓸 수 있게 판매자 id·배송 유형·속성 검사 여부를 받는다.
 */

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
};

export type Attribute = { name: string; required: boolean; options: string[] };

const blank = (s: string | null | undefined) => s == null || s.trim() === "";

/** 소분류 카테고리 선택지 "대분류 > 중분류 > 소분류" (AdminProductController.leaves) */
export async function leafCategories(): Promise<{ id: number; path: string }[]> {
  const out: { id: number; path: string }[] = [];
  const collect = (n: CatNode, path: string) => {
    if (n.children.length === 0) {
      out.push({ id: n.id, path });
      return;
    }
    for (const c of n.children) collect(c, path + " > " + c.name);
  };
  for (const top of await categoryRoots()) collect(top, top.name);
  return out;
}

/** 상품 설명 글 → HTML (빈 줄로 문단, 줄바꿈은 <br>) */
export function textToHtml(text: string | null | undefined): string {
  if (text == null || text.trim() === "") return "<p>연구용 데모 상품입니다.</p>";
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const paras = text.trim().split(/\r?\n\s*\r?\n/);
  return '<section class="space-y-3">' + paras.map((p) => "<p>" + esc(p.trim()).replace(/\r?\n/g, "<br>") + "</p>").join("") + "</section>";
}

/** 카테고리 필수 속성 (대분류~소분류에 정의된 것 모두) */
export async function attributesOf(categoryId: number): Promise<Attribute[]> {
  const path = (await categoryAncestors()).get(categoryId);
  if (!path || path.size === 0) return [];
  const rows = await sql`select a.name, a.required, a.options from category_attribute a join category c on c.id = a.category_id
    where a.category_id in ${sql([...path])} order by c.depth, a.sort_order, a.id`;
  return rows.map((r) => ({
    name: r.name as string,
    required: r.required as boolean,
    options: r.options == null ? [] : (r.options as string).split(",").map((s) => s.trim()),
  }));
}

export function validatePrice(listPrice: number, salePrice: number, stock: number) {
  if (salePrice <= 0) throw new BusinessError("판매가는 0원보다 커야 합니다");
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

/** 판매자 유형으로 정해지는 배송 유형 */
export function deliveryOf(sellerType: string, requested: string | null): string {
  if (sellerType === "DIRECT") return requested === "FRESH" ? "FRESH" : "YANGPANG";
  if (sellerType === "FULFILLMENT") return "FULFILLMENT";
  return "SELLER";
}

async function activeSeller(sellerId: number) {
  const s = (await sql`select id, seller_type, status from seller where id = ${sellerId}`)[0];
  if (!s) throw new BusinessError("판매자가 없어요");
  if (s.status !== "ACTIVE") throw new BusinessError("입점 심사 중인 판매자예요");
  return s;
}

/**
 * 상품 + 옵션 조합(item) + 판매 오퍼(vendor_item) + 가짜 사진 3장 + 속성 저장. 새 상품 id를 돌려준다.
 * enforceAttributes: 필수 속성을 빠뜨리면 실패 (판매자 등록, 기획서 시나리오 9). 운영자 직매입은 생략.
 */
export async function createProduct(sellerId: number, deliveryType: string, c: CreateProduct, attributes: Record<string, string>, enforceAttributes: boolean) {
  const category = await findCategory(c.categoryId);
  if (!category) throw new BusinessError("카테고리를 선택해 주세요");
  if (category.children.length > 0) throw new BusinessError("가장 아래 단계(소분류) 카테고리를 선택해 주세요");
  if (blank(c.name)) throw new BusinessError("상품명을 입력해 주세요");
  validatePrice(c.listPrice, c.salePrice, c.stock);
  const attrs: [string, string][] = [];
  for (const a of await attributesOf(category.id)) {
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
    let brandId: number | null = null;
    let brandName = "양팡";
    if (!blank(c.brandName)) {
      brandName = c.brandName!.trim();
      const found = (await tx`select id from brand where name = ${brandName} order by id limit 1`)[0];
      brandId = found ? found.id : (await tx`insert into brand(name) values (${brandName}) returning id`)[0].id;
    }
    const notice = JSON.stringify({ 제조사: brandName.replace(/"/g, ""), 원산지: "국내산", 품질보증기준: "관련 법 및 소비자분쟁해결기준에 따름" });
    const p = (await tx`insert into product(category_id, brand_id, name, option1_name, option2_name, description_html, notice_info, rating_avg, status)
      values (${category.id}, ${brandId}, ${c.name.trim()}, ${values1[0] === "" ? null : c.option1Name!.trim()}, ${values2[0] === "" ? null : c.option2Name!.trim()},
              ${c.descriptionHtml}, ${notice}, 0, 'ON_SALE') returning id`)[0];
    let sort = 0;
    for (const v1 of values1) {
      for (const v2 of values2) {
        const item = (await tx`insert into item(product_id, option1_value, option2_value, barcode, sort_order)
          values (${p.id}, ${v1 === "" ? null : v1}, ${v2 === "" ? null : v2}, null, ${sort++}) returning id`)[0];
        await tx`insert into vendor_item(item_id, seller_id, list_price, sale_price, stock, delivery_type, max_per_order, is_winner, status)
          values (${item.id}, ${sellerId}, ${c.listPrice}, ${c.salePrice}, ${c.stock}, ${deliveryType}, ${deliveryType === "FRESH" ? 10 : 99}, true, 'ON_SALE')`;
      }
    }
    for (let n = 1; n <= 3; n++) await tx`insert into product_image(product_id, url, sort_order) values (${p.id}, ${`/images/products/${p.id}/${n}.svg`}, ${n - 1})`;
    for (const [k, v] of attrs) await tx`insert into product_attribute(product_id, name, value) values (${p.id}, ${k}, ${v})`;
    await refreshProducts([p.id], tx as unknown as Db);
    return p.id as number;
  });
  return { id: productId, name: c.name.trim() };
}

/** 판매자 새 상품 등록. 배송 유형은 판매자 유형으로 정해진다 */
export async function createSellerProduct(sellerId: number, c: CreateProduct, attributes: Record<string, string>) {
  const s = await activeSeller(sellerId);
  return createProduct(sellerId, deliveryOf(s.seller_type, null), c, attributes, true);
}

/** 기존 상품(SKU)에 내 판매 오퍼 추가 = 카탈로그 매칭. 위너는 다시 계산해서 정한다 */
export async function addOffer(sellerId: number, itemId: number, listPrice: number, salePrice: number, stock: number): Promise<number> {
  const s = await activeSeller(sellerId);
  validatePrice(listPrice, salePrice, stock);
  const item = (await sql`select id, product_id from item where id = ${itemId}`)[0];
  if (!item) throw new BusinessError("상품 옵션을 찾을 수 없어요");
  const exists = (await sql`select count(*)::int n from vendor_item where item_id = ${itemId} and seller_id = ${sellerId}`)[0].n;
  if (exists > 0) throw new BusinessError("이미 이 옵션을 판매하고 있어요");
  const vi = (await sql`insert into vendor_item(item_id, seller_id, list_price, sale_price, stock, delivery_type, max_per_order, is_winner, status)
    values (${itemId}, ${sellerId}, ${listPrice}, ${salePrice}, ${stock}, ${deliveryOf(s.seller_type, null)}, 99, false, 'ON_SALE') returning id`)[0];
  await refreshProducts([item.product_id]);
  return vi.id as number;
}

/** 판매 오퍼 가격·재고·상태 변경 (운영자 공통) */
export async function updateVendorItem(vendorItemId: number, listPrice: number, salePrice: number, stock: number, status: string) {
  validatePrice(listPrice, salePrice, stock);
  if (status !== "ON_SALE" && status !== "STOPPED") throw new BusinessError("판매 상태를 확인해 주세요");
  const r = (await sql`update vendor_item vi set list_price = ${listPrice}, sale_price = ${salePrice}, stock = ${stock}, status = ${status}, updated_at = now()
    from item i where i.id = vi.item_id and vi.id = ${vendorItemId} returning i.product_id`)[0];
  if (!r) throw new BusinessError("판매 오퍼가 없습니다");
  await refreshProducts([r.product_id]);
}

/** 판매자가 자기 오퍼의 가격·재고·상태를 바꾼다 */
export async function updateOfferAsSeller(sellerId: number, vendorItemId: number, listPrice: number, salePrice: number, stock: number, status: string) {
  const vi = (await sql`select seller_id from vendor_item where id = ${vendorItemId}`)[0];
  if (!vi) throw new BusinessError("판매 오퍼가 없어요");
  if (vi.seller_id !== sellerId) throw new BusinessError("내 판매 상품이 아니에요");
  await updateVendorItem(vendorItemId, listPrice, salePrice, stock, status);
}
