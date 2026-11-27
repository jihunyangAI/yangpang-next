import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { Fan } from "@/components/Visual";
import { layoutData } from "@/lib/layout-data";
import { searchProducts } from "@/lib/catalog";
import { categoryRoots, selfAndDescendantIds } from "@/lib/categories";
import { arrivalLabel, cutoffText } from "@/lib/delivery";
import { forLink } from "@/lib/visuals";
import { now } from "@/lib/clock";

export const metadata = { title: "양팡프레시 - YangPang" };

/** 양팡프레시 (기획서 5.6) */
export default async function FreshPage({ searchParams }: PageProps<"/fresh">) {
  const sp = await searchParams;
  const { me } = await layoutData();
  const top = (await categoryRoots()).find((n) => n.name === "신선식품");
  if (!top) notFound();
  const category = Number(sp.category) || null;
  const scope = category == null ? [] : await selfAndDescendantIds(category);
  const cond = { categoryIds: scope, deliveryTypes: ["FRESH"], excludeSoldOut: true };
  const t = await now();
  const [best, latest, pics] = await Promise.all([
    searchProducts(cond, "SALES", 1, 10).then((r) => r.cards),
    searchProducts(cond, "LATEST", 1, 10).then((r) => r.cards),
    forLink("/fresh", 3),
  ]);
  const adult = me?.adultVerified ?? false;
  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-1.5 text-sm ${on ? "bg-fresh text-white" : "bg-gray-100 hover:bg-gray-200"}`;
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-gradient-to-r from-fresh to-brand-500 py-8 text-white md:py-10 lg:py-14">
        <div className="absolute right-[8%] top-1/2 hidden -translate-y-1/2 lg:block"><Fan urls={pics} size="md" /></div>
        <div className="container-page relative">
          <p className="text-sm font-semibold opacity-90">🥬 양팡프레시</p>
          <h1 className="mt-1 text-2xl font-black md:text-4xl">밤 12시까지 주문하면 내일 아침 7시 전 도착</h1>
          <p className="mt-2 text-sm opacity-90">
            <b>{arrivalLabel("FRESH", t)}</b> · <span>{cutoffText("FRESH", t)}</span> · 신선식품은 냉장·냉동 포장으로 문 앞에
          </p>
        </div>
      </section>

      <nav className="container-page no-scrollbar flex gap-2 overflow-x-auto py-4">
        <Link href="/fresh" className={chip(category == null)}>전체</Link>
        {top.children.map((c) => (
          <Link key={c.id} href={`/fresh?category=${c.id}`} className={chip(category === c.id)}>{c.name}</Link>
        ))}
      </nav>

      <section className="container-page pb-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-bold">새벽배송 많이 산 상품</h2>
          <Link href="/search?delivery=FRESH&sort=sales" className="text-sm text-gray-500 hover:underline">전체보기</Link>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5">
          {best.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adult} />)}
        </div>
        {best.length === 0 && <p className="py-10 text-center text-sm text-gray-400">이 분류에는 새벽배송 상품이 없어요</p>}
      </section>

      <section className="container-page pb-10">
        <h2 className="mb-3 text-lg font-bold">새로 들어온 신선식품</h2>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5">
          {latest.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adult} />)}
        </div>
      </section>
    </main>
  );
}
