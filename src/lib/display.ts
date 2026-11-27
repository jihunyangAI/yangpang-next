import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { DELIVERY_LABEL, type DeliveryType } from "./delivery";
import { productImage } from "./catalog";
import { dealWindowStart } from "./pricing";
import { DAY } from "./kst";

/** 배너·기획전 테마 (Java Banner.Theme). Tailwind 클래스가 이 파일에 그대로 있어야 CSS에 포함된다 */
export const THEMES = {
  PLUS: { label: "양팡플러스 청회색", gradient: "from-sea-600 to-sea-600" },
  SALE: { label: "특가 다홍", gradient: "from-brand-600 to-brand-600" },
  FRESH: { label: "프레시 초록", gradient: "from-fresh to-fresh" },
  BRAND: { label: "양팡 테라코타", gradient: "from-brand-700 to-brand-700" },
  DARK: { label: "짙은 먹색", gradient: "from-gray-900 to-gray-900" },
} as const;
export type Theme = keyof typeof THEMES;
export const themeGradient = (t: string) => THEMES[t as Theme]?.gradient ?? THEMES.BRAND.gradient;

export type Banner = {
  id: number;
  title: string;
  subtitle: string | null;
  caption: string | null;
  linkUrl: string;
  theme: Theme;
  sortOrder: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
};

export async function showingBanners(): Promise<Banner[]> {
  const t = await now();
  const rows = await sql`select * from banner order by sort_order, id`;
  return rows
    .map((r) => ({
      id: r.id,
      title: r.title,
      subtitle: r.subtitle,
      caption: r.caption,
      linkUrl: r.link_url,
      theme: r.theme,
      sortOrder: r.sort_order,
      active: r.active,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
    }))
    .filter((b) => b.active && (!b.startsAt || t >= b.startsAt) && (!b.endsAt || t < b.endsAt));
}

export type Exhibition = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  theme: Theme;
  couponId: number | null;
  startsAt: Date;
  endsAt: Date;
  active: boolean;
  sortOrder: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toExhibition(r: any): Exhibition {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle,
    theme: r.theme,
    couponId: r.coupon_id,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    active: r.active,
    sortOrder: r.sort_order,
  };
}

/** 진행 중인 기획전 */
export async function liveExhibitions(): Promise<Exhibition[]> {
  const t = await now();
  const rows = await sql`select * from exhibition where active and starts_at <= ${t} and ends_at > ${t} order by sort_order, id`;
  return rows.map(toExhibition);
}

export async function homeSections(): Promise<{ kind: string; title: string }[]> {
  const rows = await sql`select kind, title from home_section where visible order by sort_order, kind`;
  return rows.map((r) => ({ kind: r.kind, title: r.title }));
}

// ---------------------------------------------------------------- 오늘의 특가 카드 (Java DealController.DealCard)

export type DealCard = {
  dealId: number;
  vendorItemId: number;
  productId: number;
  name: string;
  optionText: string | null;
  dealPrice: number;
  salePrice: number;
  quantity: number;
  sold: number;
  maxPerOrder: number;
  deliveryLabel: string;
  rating: number;
  reviewCount: number;
  itemId: number;
  imageUrl: string;
  remaining: number;
  soldOut: boolean;
  soldPercent: number;
  discountRate: number;
};

export async function activeDealCards(): Promise<DealCard[]> {
  const t = await now();
  const rows = await sql`select d.id, vi.id as vi_id, p.id as product_id, p.name, concat_ws(' / ', i.option1_value, i.option2_value) as opt,
      d.deal_price, vi.sale_price, d.quantity, d.sold, d.max_per_order, vi.delivery_type, p.rating_avg, p.review_count, i.id as item_id,
      c.name as category_name
    from deal d join vendor_item vi on vi.id = d.vendor_item_id join item i on i.id = vi.item_id
      join product p on p.id = i.product_id join category c on c.id = p.category_id
    where d.starts_at <= ${t} and d.ends_at > ${t} and vi.status = 'ON_SALE' and d.deal_price < vi.sale_price
    order by (d.sold >= d.quantity), d.source desc, (vi.sale_price - d.deal_price) * 1.0 / vi.sale_price desc, d.id`;
  return rows.map((r) => {
    const remaining = Math.max(0, r.quantity - r.sold);
    return {
      dealId: r.id,
      vendorItemId: r.vi_id,
      productId: r.product_id,
      name: r.name,
      optionText: r.opt ? r.opt : null,
      dealPrice: r.deal_price,
      salePrice: r.sale_price,
      quantity: r.quantity,
      sold: r.sold,
      maxPerOrder: r.max_per_order,
      deliveryLabel: DELIVERY_LABEL[r.delivery_type as DeliveryType],
      rating: Number(r.rating_avg),
      reviewCount: r.review_count,
      itemId: r.item_id,
      imageUrl: productImage(r.product_id, 1, r.category_name),
      remaining,
      soldOut: remaining === 0,
      soldPercent: Math.round((100 * r.sold) / r.quantity),
      discountRate: Math.round((100 * (r.sale_price - r.deal_price)) / r.sale_price),
    };
  });
}

/** 오늘의 특가 기간 끝(다음 날 07:00)까지 남은 밀리초 */
export async function dealEndsInMillis(): Promise<number> {
  const t = await now();
  return dealWindowStart(t).getTime() + DAY - t.getTime();
}
