import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { categoryPath, type CatNode } from "./categories";
import { arrivalLabel, cutoffText, DELIVERY_LABEL, isYangpangLogistics, type DeliveryType } from "./delivery";
import { policies } from "./policy";
import { activeDealsFor, dealRemaining, dealSoldPercent, unitPrice } from "./pricing";
import { productImage, searchProducts, type ProductCard } from "./catalog";
import { num } from "./format";

/** 상품 상세 화면 데이터 (Java ProductDetailService / ProductDetailView) */

export const SELLER_TYPE_LABEL: Record<string, string> = { DIRECT: "양팡 직매입", FULFILLMENT: "판매자양팡", MARKETPLACE: "판매자배송" };

type ItemRow = { id: number; option1: string | null; option2: string | null; offers: OfferLite[] };
type OfferLite = {
  id: number;
  sellerId: number;
  sellerActive: boolean;
  salePrice: number;
  listPrice: number;
  plusPrice: number | null;
  bizPrice: number | null;
  stock: number;
  deliveryType: DeliveryType;
  maxPerOrder: number;
  winner: boolean;
  status: string;
};

const soldOut = (v: OfferLite) => v.stock <= 0 || v.status !== "ON_SALE";

/** SKU의 대표 판매 오퍼: 위너 중 구매 가능한 것 우선, 그다음 최저가 */
function offerOf(item: ItemRow): OfferLite | null {
  const winners = item.offers.filter((v) => v.winner);
  winners.sort((a, b) => Number(soldOut(a)) - Number(soldOut(b)) || a.salePrice - b.salePrice);
  return winners[0] ?? null;
}

export type OptionChoice = { value: string; itemId: number; selected: boolean; soldOut: boolean };

export type DetailView = {
  productId: number;
  name: string;
  brandName: string | null;
  brandId: number | null;
  breadcrumb: CatNode[];
  images: string[];
  rating: number;
  reviewCount: number;
  option1Name: string | null;
  option2Name: string | null;
  option1Choices: OptionChoice[];
  option2Choices: OptionChoice[];
  offer: {
    itemId: number;
    vendorItemId: number;
    optionText: string | null;
    salePrice: number;
    listPrice: number;
    plusPrice: number | null;
    discountRate: number;
    stock: number;
    maxQuantity: number;
    soldOut: boolean;
    deliveryType: DeliveryType;
    deliveryLabel: string;
    arrivalText: string;
    cutoffText: string | null;
    shippingText: string;
    sellerName: string;
    sellerTypeLabel: string;
    sellerBusinessNo: string;
    sellerCeo: string;
    sellerAddress: string;
    sellerPhone: string;
    offerCount: number;
    deal: { dealPrice: number; remaining: number; quantity: number; soldPercent: number; endsInMillis: number; maxPerOrder: number; discountRate: number } | null;
    bizPrice: number | null;
  };
  descriptionHtml: string | null;
  notice: [string, string][];
  related: ProductCard[];
  adult: boolean;
};

export async function productDetail(productId: number, itemId: number | null): Promise<DetailView | null> {
  const p = (await sql`select p.*, b.name as brand_name, c.name as category_name from product p
    left join brand b on b.id = p.brand_id join category c on c.id = p.category_id where p.id = ${productId} and p.status = 'ON_SALE'`)[0];
  if (!p) return null;
  const itemRows = await sql`select id, option1_value, option2_value from item where product_id = ${productId} order by sort_order, id`;
  if (itemRows.length === 0) return null;
  const offerRows = await sql`select vi.*, s.status as seller_status from vendor_item vi join seller s on s.id = vi.seller_id
    where vi.item_id in ${sql(itemRows.map((r) => r.id))}`;
  const items: ItemRow[] = itemRows.map((r) => ({
    id: r.id,
    option1: r.option1_value,
    option2: r.option2_value,
    offers: offerRows
      .filter((v) => v.item_id === r.id)
      .map((v) => ({
        id: v.id,
        sellerId: v.seller_id,
        sellerActive: v.seller_status === "ACTIVE",
        salePrice: v.sale_price,
        listPrice: v.list_price,
        plusPrice: v.plus_price,
        bizPrice: v.biz_price,
        stock: v.stock,
        deliveryType: v.delivery_type,
        maxPerOrder: v.max_per_order,
        winner: v.is_winner,
        status: v.status,
      })),
  }));
  const selected =
    items.find((i) => i.id === itemId) ??
    items.find((i) => {
      const o = offerOf(i);
      return o != null && !soldOut(o);
    }) ??
    items[0];
  const vi = offerOf(selected);
  if (!vi) return null;

  // 옵션 버튼
  const option1Choices: OptionChoice[] = [];
  if (selected.option1 != null) {
    const values = [...new Set(items.map((i) => i.option1 as string))];
    for (const v of values) {
      const withV = items.filter((i) => i.option1 === v);
      const target = withV.find((i) => i.option2 === selected.option2) ?? withV[0];
      const allSoldOut = withV.every((i) => {
        const o = offerOf(i);
        return o == null || soldOut(o);
      });
      option1Choices.push({ value: v, itemId: target.id, selected: v === selected.option1, soldOut: allSoldOut });
    }
  }
  const option2Choices: OptionChoice[] =
    selected.option2 == null
      ? []
      : items
          .filter((i) => i.option1 === selected.option1)
          .map((i) => {
            const o = offerOf(i);
            return { value: i.option2 as string, itemId: i.id, selected: i.id === selected.id, soldOut: o == null || soldOut(o) };
          });

  const seller = (await sql`select * from seller where id = ${vi.sellerId}`)[0];
  const pol = await policies();
  const t = await now();
  const deals = await activeDealsFor([vi.id]);
  const up = unitPrice({ salePrice: vi.salePrice, plusPrice: vi.plusPrice, bizPrice: vi.bizPrice }, deals.get(vi.id), false);
  const deal = up.deal
    ? {
        dealPrice: up.deal.dealPrice,
        remaining: dealRemaining(up.deal),
        quantity: up.deal.quantity,
        soldPercent: dealSoldPercent(up.deal),
        endsInMillis: Math.max(0, new Date(up.deal.endsAt).getTime() - t.getTime()),
        maxPerOrder: up.deal.maxPerOrder,
        discountRate: Math.round((100 * (vi.salePrice - up.deal.dealPrice)) / vi.salePrice),
      }
    : null;

  let shippingText: string;
  if (vi.deliveryType === "GLOBAL") {
    shippingText = `해외 배송 · 무료배송 (${num(pol.SHIPPING_FREE_THRESHOLD)}원 이상, 미만 ${num(pol.GLOBAL_SHIPPING_FEE)}원 · 플러스 무료 · 다른 상품과 따로 배송)`;
  } else if (isYangpangLogistics(vi.deliveryType)) {
    shippingText = `무료배송 (${num(pol.SHIPPING_FREE_THRESHOLD)}원 이상 구매 시, 미만 ${num(pol.SHIPPING_FEE)}원 · 양팡플러스 회원은 항상 무료)`;
  } else if (seller.free_shipping_threshold != null) {
    shippingText = `배송비 ${num(seller.shipping_fee)}원 (${num(seller.free_shipping_threshold)}원 이상 구매 시 무료, 판매자 상품끼리 묶음배송)`;
  } else {
    shippingText = `배송비 ${num(seller.shipping_fee)}원 (판매자 상품끼리 묶음배송)`;
  }

  let notice: [string, string][] = [];
  try {
    if (p.notice_info) notice = Object.entries(JSON.parse(p.notice_info)).map(([k, v]) => [k, String(v)]);
  } catch {
    notice = [];
  }

  const images = (await sql`select url from product_image where product_id = ${productId} order by sort_order, id`).map((r) => r.url as string);
  // 저장된 이미지 주소(/images/products/{id}/{n}.svg)는 카테고리 사진으로 바로 바꿔 보낸다
  const shownImages = images.map((u) => {
    const m = u.match(/^\/images\/products\/(\d+)\/(\d+)\.svg$/);
    return m ? productImage(Number(m[1]), Number(m[2]), p.category_name) : u;
  });

  const related = (await searchProducts({ categoryIds: [p.category_id], excludeSoldOut: true }, "RANKING", 1, 7)).cards
    .filter((c) => c.productId !== productId)
    .slice(0, 6);

  const optionText = selected.option1 == null ? null : selected.option2 == null ? selected.option1 : `${selected.option1} / ${selected.option2}`;

  return {
    productId: p.id,
    name: p.name,
    brandName: p.brand_name,
    brandId: p.brand_id,
    breadcrumb: await categoryPath(p.category_id),
    images: shownImages.length > 0 ? shownImages : [productImage(p.id, 1, p.category_name)],
    rating: Number(p.rating_avg),
    reviewCount: p.review_count,
    option1Name: p.option1_name,
    option2Name: p.option2_name,
    option1Choices,
    option2Choices,
    offer: {
      itemId: selected.id,
      vendorItemId: vi.id,
      optionText,
      salePrice: vi.salePrice,
      listPrice: vi.listPrice,
      plusPrice: vi.plusPrice != null && vi.plusPrice < vi.salePrice ? vi.plusPrice : null,
      discountRate: vi.listPrice <= 0 || vi.salePrice >= vi.listPrice ? 0 : Math.trunc(((vi.listPrice - vi.salePrice) * 100) / vi.listPrice),
      stock: vi.stock,
      maxQuantity: Math.max(1, Math.min(vi.maxPerOrder, vi.stock)),
      soldOut: soldOut(vi),
      deliveryType: vi.deliveryType,
      deliveryLabel: DELIVERY_LABEL[vi.deliveryType],
      arrivalText: arrivalLabel(vi.deliveryType, t),
      cutoffText: cutoffText(vi.deliveryType, t),
      shippingText,
      sellerName: seller.name,
      sellerTypeLabel: SELLER_TYPE_LABEL[seller.seller_type] ?? seller.seller_type,
      sellerBusinessNo: seller.business_no,
      sellerCeo: seller.ceo_name,
      sellerAddress: seller.business_address,
      sellerPhone: seller.cs_phone,
      offerCount: selected.offers.filter((o) => o.status === "ON_SALE" && o.sellerActive).length,
      deal,
      bizPrice: vi.bizPrice != null && vi.bizPrice < vi.salePrice ? vi.bizPrice : null,
    },
    descriptionHtml: p.description_html,
    notice,
    related,
    adult: p.adult,
  };
}

/** "다른 판매자 보기": 같은 옵션의 모든 판매 오퍼 (가격 낮은 순) */
export async function otherOffers(itemId: number) {
  const rows = await sql`select vi.id, s.name, s.seller_type, vi.sale_price, vi.stock, vi.delivery_type, vi.is_winner,
      s.shipping_fee, s.free_shipping_threshold, vi.item_condition
    from vendor_item vi join seller s on s.id = vi.seller_id
    where vi.item_id = ${itemId} and vi.status = 'ON_SALE' and s.status = 'ACTIVE'
    order by (vi.stock <= 0), vi.sale_price, vi.id`;
  return rows.map((r) => ({
    vendorItemId: r.id as number,
    sellerName: r.name as string,
    salePrice: r.sale_price as number,
    stock: r.stock as number,
    deliveryType: r.delivery_type as string,
    deliveryLabel: DELIVERY_LABEL[r.delivery_type as DeliveryType],
    winner: r.is_winner as boolean,
    shippingFee: r.shipping_fee as number,
    condition: r.item_condition as string,
  }));
}

/** 조회 기록: 랭킹 지표(하루 조회 수) + 회원 최근 본 상품(50개까지) + 행동 로그 */
export async function recordProductView(productId: number, memberId: number | null) {
  const t = await now();
  const day = new Date(t.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  await sql`insert into product_view_daily(product_id, day, views) values (${productId}, ${day}, 1)
    on conflict (product_id, day) do update set views = product_view_daily.views + 1`;
  if (memberId != null) {
    await sql`insert into recent_view(member_id, product_id, viewed_at) values (${memberId}, ${productId}, ${t})
      on conflict (member_id, product_id) do update set viewed_at = excluded.viewed_at`;
    await sql`delete from recent_view where member_id = ${memberId} and product_id not in
      (select product_id from recent_view where member_id = ${memberId} order by viewed_at desc limit 50)`;
    await sql`insert into user_event(member_id, event_type, product_id, created_at) values (${memberId}, 'VIEW', ${productId}, ${t})`;
  }
}

export async function isWished(memberId: number, productId: number): Promise<boolean> {
  return (await sql`select 1 from wishlist where member_id = ${memberId} and product_id = ${productId}`).length > 0;
}

/** 정기배송을 고를 수 있는 상품 (대분류에 재구매 주기가 있음) */
export async function subscribable(productId: number): Promise<boolean> {
  const r = await sql`select tc.repurchase_days from product p join category_tree t on t.id = p.category_id
    join category tc on tc.id = t.top_id where p.id = ${productId}`;
  return r.length > 0 && r[0].repurchase_days != null;
}
