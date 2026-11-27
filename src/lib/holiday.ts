import "server-only";
import { categoryRoots, selfAndDescendantIds } from "./categories";
import { searchProducts, type ProductCard } from "./catalog";
import { sql } from "./db";

/**
 * 홀리데이 선물 가이드 (design_yangpang.md 5.2). 새 데이터 없이 기존 상품을
 * "받는 사람"별 대분류 + 가격 조건으로 묶어 판매량순으로 보여준다.
 */
export const GIFT_TABS = [
  { key: "parents", label: "부모님께", note: "건강·주방 선물", roots: ["헬스/건강식품", "주방용품"], max: null },
  { key: "lover", label: "연인에게", note: "뷰티·패션 선물", roots: ["뷰티", "패션의류/잡화"], max: null },
  { key: "kids", label: "아이에게", note: "장난감·유아용품", roots: ["완구/취미", "출산/유아동"], max: null },
  { key: "coworker", label: "동료에게", note: "부담 없는 실용 선물", roots: ["문구/오피스", "식품"], max: 30_000 },
  { key: "under10k", label: "1만원 이하", note: "작은 마음 선물", roots: null, max: 10_000 },
] as const;
export type GiftTabKey = (typeof GIFT_TABS)[number]["key"];

export async function giftGuide(perTab: number): Promise<{ key: GiftTabKey; label: string; note: string; cards: ProductCard[] }[]> {
  const roots = await categoryRoots();
  return Promise.all(
    GIFT_TABS.map(async (t) => {
      let categoryIds: number[] | undefined;
      if (t.roots) {
        const ids = await Promise.all(roots.filter((r) => (t.roots as readonly string[]).includes(r.name)).map((r) => selfAndDescendantIds(r.id)));
        categoryIds = ids.flat();
      }
      const r = await searchProducts({ categoryIds, maxPrice: t.max, minPrice: t.max ? 1_000 : null, excludeSoldOut: true, minRating: null }, "SALES", 1, perTab);
      return { key: t.key, label: t.label, note: t.note, cards: r.cards };
    }),
  );
}

/**
 * 홈 히어로에 쌓아 둘 선물 상품 (2026-11-28 사용자 요청: 향수·화장품 같은 선물로 빈 공간 채우기).
 * 향수 사진은 없어서 화장품(립스틱·쿠션·토너·크림) + 선물 단골(지갑·무선이어폰·와인)에서 판매량 1위씩.
 */
const HERO_GIFT_CATEGORIES = ["립스틱", "쿠션팩트", "토너", "크림", "지갑", "무선이어폰", "전통주·와인"];

export async function heroGiftPicks(): Promise<ProductCard[]> {
  const rows = await sql`select id, name from category where name in ${sql(HERO_GIFT_CATEGORIES)}`;
  const byName = new Map(rows.map((r) => [r.name as string, r.id as number]));
  const picks = await Promise.all(
    HERO_GIFT_CATEGORIES.map(async (n) => {
      const id = byName.get(n);
      if (!id) return null;
      const r = await searchProducts({ categoryIds: [id], excludeSoldOut: true }, "SALES", 1, 1);
      return r.cards[0] ?? null;
    }),
  );
  return picks.filter((c): c is ProductCard => c != null);
}
