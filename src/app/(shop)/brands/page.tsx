import Link from "next/link";
import { Strip } from "@/components/Visual";
import { brandPhotos } from "@/lib/visuals";
import { sql } from "@/lib/db";

export const metadata = { title: "브랜드관 - YangPang" };

/** 브랜드관: 상품 3개 이상인 브랜드, 많이 팔린 순 */
export default async function BrandsPage() {
  const brands = await sql`select b.id, b.name, count(p.id)::int as products,
      round(avg(p.rating_avg) filter (where p.review_count > 0), 1)::text as rating
    from brand b join product p on p.brand_id = b.id and p.status = 'ON_SALE'
    group by b.id, b.name having count(p.id) >= 3
    order by sum(p.sales_count) desc, b.id limit 60`;
  const pics = await Promise.all(brands.map((b) => brandPhotos(b.id, 3)));
  return (
    <main className="flex-1">
      <div className="container-page py-6">
        <h1 className="text-2xl font-extrabold tracking-tight">브랜드관</h1>
        <p className="mt-1 text-sm text-gray-500">많이 팔린 브랜드 순 · 모든 브랜드는 연구용 가짜 브랜드예요</p>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {brands.map((b, i) => (
            <li key={b.id}>
              <Link href={`/brands/${b.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl bg-white text-center ring-1 ring-gray-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-400">
                <Strip urls={pics[i]} height="h-20 sm:h-24" />
                <span className="mx-auto -mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-white text-lg font-black text-brand-700 shadow-sm ring-2 ring-brand-100">
                  {(b.name as string).substring(0, 1)}
                </span>
                <b className="mt-1.5 px-2 text-sm">{b.name}</b>
                <span className="mb-3 mt-0.5 text-xs text-gray-500">상품 {b.products}개{b.rating != null ? ` · ★${b.rating}` : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
