import "server-only";
import { sql, type Db } from "./db";
import type { DeliveryType } from "./delivery";

/** 판매 오퍼 (vendor_item + item + product + seller) 한 줄 */
export type OfferRow = {
  id: number;
  itemId: number;
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  adult: boolean;
  option1: string | null;
  option2: string | null;
  sellerId: number;
  sellerName: string;
  sellerType: string;
  sellerShippingFee: number;
  sellerFreeThreshold: number | null;
  listPrice: number;
  salePrice: number;
  plusPrice: number | null;
  bizPrice: number | null;
  stock: number;
  deliveryType: DeliveryType;
  maxPerOrder: number;
  winner: boolean;
  status: string;
  condition: string;
  refurbNote: string | null;
  productStatus: string;
};

export const CONDITION_LABEL: Record<string, string> = {
  NEW: "새 상품",
  REFURB_BEST: "리퍼 최상",
  REFURB_GOOD: "리퍼 상",
  REFURB_FAIR: "리퍼 중",
};
export const CONDITION_DESC: Record<string, string> = {
  NEW: "",
  REFURB_BEST: "포장만 개봉, 사용 흔적 없음",
  REFURB_GOOD: "외관에 아주 작은 흠집, 기능 정상",
  REFURB_FAIR: "외관 흠집 있음, 점검·수리 후 기능 정상",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toOffer(r: any): OfferRow {
  return {
    id: r.id,
    itemId: r.item_id,
    productId: r.product_id,
    productName: r.product_name,
    categoryId: r.category_id,
    categoryName: r.category_name,
    adult: r.adult,
    option1: r.option1_value,
    option2: r.option2_value,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    sellerType: r.seller_type,
    sellerShippingFee: r.seller_shipping_fee,
    sellerFreeThreshold: r.seller_free_threshold,
    listPrice: r.list_price,
    salePrice: r.sale_price,
    plusPrice: r.plus_price,
    bizPrice: r.biz_price,
    stock: r.stock,
    deliveryType: r.delivery_type,
    maxPerOrder: r.max_per_order,
    winner: r.is_winner,
    status: r.status,
    condition: r.item_condition,
    refurbNote: r.refurb_note,
    productStatus: r.product_status,
  };
}

export const OFFER_SELECT = sql`select vi.id, vi.item_id, i.product_id, p.name as product_name, p.category_id, c.name as category_name, p.adult,
  i.option1_value, i.option2_value, vi.seller_id, s.name as seller_name, s.seller_type, s.shipping_fee as seller_shipping_fee,
  s.free_shipping_threshold as seller_free_threshold, vi.list_price, vi.sale_price, vi.plus_price, vi.biz_price, vi.stock,
  vi.delivery_type, vi.max_per_order, vi.is_winner, vi.status, vi.item_condition, vi.refurb_note, p.status as product_status
  from vendor_item vi join item i on i.id = vi.item_id join product p on p.id = i.product_id
  join category c on c.id = p.category_id join seller s on s.id = vi.seller_id`;

export async function offersByIds(ids: number[], db: Db = sql): Promise<Map<number, OfferRow>> {
  if (ids.length === 0) return new Map();
  const rows = await db`${OFFER_SELECT} where vi.id in ${sql(ids)}`;
  return new Map(rows.map((r) => [r.id as number, toOffer(r)]));
}

export async function offerById(id: number, db: Db = sql): Promise<OfferRow | null> {
  return (await offersByIds([id], db)).get(id) ?? null;
}

export const offerSoldOut = (o: OfferRow) => o.stock <= 0 || o.status !== "ON_SALE";
export const offerMax = (o: OfferRow) => Math.max(1, Math.min(o.maxPerOrder, o.stock));
export const offerDiscountRate = (o: OfferRow) => (o.listPrice <= 0 || o.salePrice >= o.listPrice ? 0 : Math.trunc(((o.listPrice - o.salePrice) * 100) / o.listPrice));

/** "블랙 / M" */
export function optionText(o: { option1: string | null; option2: string | null }): string | null {
  if (o.option1 == null) return null;
  return o.option2 == null ? o.option1 : o.option1 + " / " + o.option2;
}

/** 주문서·장바구니에 붙일 옵션 문구 (리퍼면 등급 표시) */
export function optionTextWithCondition(o: OfferRow): string | null {
  const base = optionText(o);
  if (o.condition === "NEW") return base;
  return (base == null || base.trim() === "" ? "" : base + " ") + "[" + CONDITION_LABEL[o.condition] + "]";
}
