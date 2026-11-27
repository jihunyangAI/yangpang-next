import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { Fan } from "@/components/Visual";
import { layoutData } from "@/lib/layout-data";
import { pageNumbers, parseSort, searchProducts, SORTS } from "@/lib/catalog";
import { brandPhotos } from "@/lib/visuals";
import { sql } from "@/lib/db";
import { num } from "@/lib/format";

async function findBrand(raw: string) {
  const id = Number(raw);
  if (!Number.isSafeInteger(id)) return null;
  return (await sql`select id, name from brand where id = ${id}`)[0] ?? null;
}

export async function generateMetadata({ params }: PageProps<"/brands/[id]">) {
  const b = await findBrand((await params).id);
  return { title: `${b ? b.name + " 브랜드관" : "브랜드관"} - YangPang` };
}

/** 브랜드 상세 (40개씩) */
export default async function BrandPage({ params, searchParams }: PageProps<"/brands/[id]">) {
  const brand = await findBrand((await params).id);
  if (!brand) notFound();
  const id = brand.id as number;
  const sp = await searchParams;
  const { me } = await layoutData();
  const sort = parseSort(typeof sp.sort === "string" ? sp.sort : null);
  const page = Math.max(1, Number(sp.page) || 1);
  const [products, stats, pics] = await Promise.all([
    searchProducts({ brandIds: [id] }, sort, page, 40),
    sql`select count(*)::int as products, coalesce(sum(review_count), 0)::int as reviews,
          round(avg(rating_avg) filter (where review_count > 0), 1)::text as rating
        from product where brand_id = ${id} and status = 'ON_SALE'`.then((r) => r[0]),
    brandPhotos(id, 3),
  ]);
  const adult = me?.adultVerified ?? false;
  const url = (s: string, p?: number) => `/brands/${id}?sort=${s.toLowerCase()}${p ? `&page=${p}` : ""}`;
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-gray-900 py-8 text-white md:py-14">
        <div className="absolute right-10 top-1/2 hidden -translate-y-1/2 md:block"><Fan urls={pics} size="md" /></div>
        <div className="container-page relative flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-2xl font-black text-gray-900">
            {(brand.name as string).substring(0, 1)}
          </span>
          <div>
            <p className="text-xs text-gray-400"><Link href="/brands" className="hover:underline">브랜드관</Link> ›</p>
            <h1 className="text-2xl font-extrabold tracking-tight">{brand.name}</h1>
            <p className="mt-1 text-sm text-gray-300">
              상품 {stats.products}개 · 리뷰 {num(stats.reviews)}개{stats.rating != null ? ` · 평균 ★${stats.rating}` : ""}
            </p>
          </div>
        </div>
      </section>
      <div className="container-page py-5">
        <nav className="no-scrollbar mb-4 flex gap-3 overflow-x-auto border-b border-gray-100 pb-3 text-sm">
          {SORTS.map(([k, label]) => (
            <Link key={k} href={url(k)} className={`shrink-0 ${k === sort ? "font-bold text-brand-700" : "text-gray-500 hover:text-gray-900"}`}>{label}</Link>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {products.cards.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adult} />)}
        </div>
        {products.totalPages > 1 && (
          <nav className="mt-8 flex flex-wrap justify-center gap-1">
            {pageNumbers(page, products.totalPages).map((n) => (
              <Link key={n} href={url(sort, n)} className={`min-w-9 rounded px-3 py-1.5 text-center text-sm ${n === page ? "bg-gray-900 text-white" : "bg-gray-100 hover:bg-gray-200"}`}>{n}</Link>
            ))}
          </nav>
        )}
      </div>
    </main>
  );
}
