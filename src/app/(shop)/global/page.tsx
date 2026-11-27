import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { Fan } from "@/components/Visual";
import { layoutData } from "@/lib/layout-data";
import { searchProducts } from "@/lib/catalog";
import { selfAndDescendantIds } from "@/lib/categories";
import { arrivalLabel } from "@/lib/delivery";
import { forLink } from "@/lib/visuals";
import { now } from "@/lib/clock";
import { sql } from "@/lib/db";
import { num } from "@/lib/format";

export const metadata = { title: "양팡직구 - YangPang" };

/** 양팡직구 (M4 ⑤) */
export default async function GlobalPage({ searchParams }: PageProps<"/global">) {
  const sp = await searchParams;
  const { me, policy } = await layoutData();
  const category = Number(sp.category) || null;
  const scope = category == null ? [] : await selfAndDescendantIds(category);
  const cond = { categoryIds: scope, deliveryTypes: ["GLOBAL"], excludeSoldOut: true };
  const t = await now();
  const [tops, best, latest, pics] = await Promise.all([
    sql`select c.id, c.name from category c where c.id in (
          select t.top_id from product p join category_tree t on t.id = p.category_id
          where p.status = 'ON_SALE' and p.rep_delivery_type = 'GLOBAL') order by c.sort_order, c.id`,
    searchProducts(cond, "SALES", 1, 10).then((r) => r.cards),
    category == null ? searchProducts(cond, "LATEST", 1, 10).then((r) => r.cards) : Promise.resolve([]),
    forLink("/global", 3),
  ]);
  const adult = me?.adultVerified ?? false;
  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-1.5 text-sm ${on ? "bg-sea-700 text-white" : "bg-gray-100 hover:bg-gray-200"}`;
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-sea-600 py-8 text-white md:py-10 lg:py-14">
        <div className="absolute right-[8%] top-1/2 hidden -translate-y-1/2 lg:block"><Fan urls={pics} size="md" /></div>
        <div className="container-page relative">
          <p className="text-sm font-semibold opacity-90">🌏 양팡직구</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight md:text-4xl">해외 상품을 국내 배송처럼</h1>
          <p className="mt-2 text-sm opacity-90">
            <b>{arrivalLabel("GLOBAL", t)}</b> · <span>{num(policy.SHIPPING_FREE_THRESHOLD)}원 이상 무료배송</span>(플러스 회원 항상 무료) · 주문할 때
            개인통관고유부호 필요 · 연구용 모의 상품
          </p>
        </div>
      </section>

      <nav className="container-page no-scrollbar flex gap-2 overflow-x-auto py-4">
        <Link href="/global" className={chip(category == null)}>전체</Link>
        {tops.map((c) => (
          <Link key={c.id} href={`/global?category=${c.id}`} className={chip(category === c.id)}>{c.name}</Link>
        ))}
      </nav>

      <section className="container-page pb-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="section-title">직구 많이 산 상품</h2>
          <Link href="/search?delivery=GLOBAL&sort=sales" className="text-sm font-medium text-gray-600 hover:text-gray-900">전체 보기 ›</Link>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5">
          {best.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adult} />)}
        </div>
        {best.length === 0 && <p className="py-10 text-center text-sm text-gray-400">이 분류에는 직구 상품이 없어요</p>}
      </section>

      {latest.length > 0 && (
        <section className="container-page pb-10">
          <h2 className="mb-3 section-title">새로 들어온 직구 상품</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5">
            {latest.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adult} />)}
          </div>
        </section>
      )}
    </main>
  );
}
