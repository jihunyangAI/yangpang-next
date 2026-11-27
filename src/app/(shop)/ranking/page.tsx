import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { layoutData } from "@/lib/layout-data";
import { searchProducts } from "@/lib/catalog";
import { selfAndDescendantIds } from "@/lib/categories";

export const metadata = { title: "양팡 랭킹 - YangPang" };

/** 양팡 랭킹 (상위 50개) */
export default async function RankingPage({ searchParams }: PageProps<"/ranking">) {
  const sp = await searchParams;
  const { me, roots } = await layoutData();
  const category = Number(sp.category) || null;
  const scope = category == null ? [] : await selfAndDescendantIds(category);
  const cards = (await searchProducts({ categoryIds: scope, excludeSoldOut: true }, "RANKING", 1, 50)).cards;
  const adult = me?.adultVerified ?? false;
  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-1.5 text-sm ${on ? "bg-gray-900 text-white" : "bg-gray-100 hover:bg-gray-200"}`;
  return (
    <main className="flex-1">
      <div className="container-page py-6">
        <h1 className="text-2xl font-extrabold tracking-tight">양팡 랭킹</h1>
        <p className="mt-1 text-xs text-gray-500">
          판매량·조회·구매 전환·리뷰·가격·배송 속도·반품률을 함께 따져 매긴 순위예요. 10분마다 바뀌어요. 광고비를 받고 순위를 올려 주지 않아요.
        </p>
        <nav className="no-scrollbar my-4 flex gap-2 overflow-x-auto">
          <Link href="/ranking" className={chip(category == null)}>전체</Link>
          {roots.map((c) => (
            <Link key={c.id} href={`/ranking?category=${c.id}`} className={chip(category === c.id)}>{c.name}</Link>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {cards.map((card, i) => (
            <div key={card.productId} className="relative">
              <span className={`absolute right-0 top-0 z-10 flex h-8 min-w-8 items-center justify-center rounded-bl-lg rounded-tr-xl px-1.5 text-sm font-extrabold tabular-nums text-white ${i < 3 ? "bg-gold" : "bg-gray-900/75"}`}>
                {i + 1}
              </span>
              <ProductCard card={card} adultVerified={adult} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
