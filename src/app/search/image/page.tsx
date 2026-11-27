import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { ImageUpload } from "@/components/client/ImageUpload";
import { layoutData } from "@/lib/layout-data";
import { COLORS, hex } from "@/lib/colors";
import { decodeHistogram, swatchHistogram } from "@/lib/color-histogram";
import { imageSearch, queryColors } from "@/lib/image-search";
import { cardsByIds } from "@/lib/catalog";

export const metadata = { title: "이미지로 찾기 - YangPang" };

const MIN_SCORE = 0.15; // 고른 색이 상품 사진의 15% 이상 (실제 사진은 바탕·다른 색이 섞여 있음)

/** 이미지 검색 (M4 ⑦). 사진을 올리거나 색을 고르면 색 분포가 비슷한 상품 */
export default async function ImageSearchPage({ searchParams }: PageProps<"/search/image">) {
  const sp = await searchParams;
  const { me } = await layoutData();
  const chosen = typeof sp.color === "string" && COLORS[sp.color] ? sp.color : null;
  const uploaded = sp.uploaded !== undefined && typeof sp.h === "string";
  const query = chosen ? swatchHistogram(COLORS[chosen]) : uploaded ? decodeHistogram(sp.h as string) : null;
  let results: { card: Awaited<ReturnType<typeof cardsByIds>>[number]; percent: number }[] | null = null;
  if (query) {
    const hits = await imageSearch(query, 40, MIN_SCORE);
    const cards = new Map((await cardsByIds(hits.map((h) => h.productId))).map((c) => [c.productId, c]));
    results = hits.filter((h) => cards.has(h.productId)).map((h) => ({ card: cards.get(h.productId)!, percent: Math.round(h.score * 100) }));
  }
  const adult = me?.adultVerified ?? false;
  const badColor = typeof sp.color === "string" && !chosen;
  return (
    <main className="flex-1">
      <div className="container-page py-6 md:py-8">
        <h1 className="text-xl font-bold md:text-2xl">📷 이미지로 찾기</h1>
        <p className="mt-1 text-sm text-gray-500">
          사진의 <b>색 분포</b>가 비슷한 상품을 찾아요. 연구용 단순 유사도라 무엇이 찍혔는지는 알아보지 못하고 색만 봐요. 올린 사진은 저장하지 않아요.
        </p>
        {badColor && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">고를 수 있는 색이 아니에요</p>}

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <ImageUpload />
          <div className="rounded-3xl bg-white p-5">
            <p className="font-bold">사진이 없으면 색으로</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(COLORS).map(([name, rgb]) => (
                <Link key={name} href={`/search/image?color=${encodeURIComponent(name)}`}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm hover:border-gray-500 ${chosen === name ? "border-gray-900 font-bold" : "border-gray-200"}`}>
                  <span className="h-4 w-4 rounded-full border border-gray-300" style={{ background: hex(rgb) }}></span>
                  <span>{name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {results != null && query && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold">{uploaded && !chosen ? "올린 사진의 주요 색" : "고른 색"}</span>
              {queryColors(query).map((qc, i) => (
                <span key={i} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1">
                  <span className="h-4 w-4 rounded-full border border-gray-300" style={{ background: qc.hex }}></span>
                  <span>{qc.name}계열 {qc.percent}%</span>
                </span>
              ))}
            </div>
            {results.length === 0 && <p className="mt-8 rounded-3xl bg-white py-12 text-center text-gray-400">색이 비슷한 상품을 찾지 못했어요</p>}
            <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5">
              {results.map((r) => (
                <div key={r.card.productId} className="relative">
                  <ProductCard card={r.card} adultVerified={adult} />
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-gray-900/80 px-2 py-0.5 text-[11px] font-bold text-white">색 {r.percent}% 일치</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
