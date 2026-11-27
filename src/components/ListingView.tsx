import Link from "next/link";
import { ProductCard } from "./ProductCard";
import { LoadMore } from "./client/LoadMore";
import type { CatNode } from "@/lib/categories";
import type { BrandFacet, SearchPage } from "@/lib/catalog";
import type { Popular } from "@/lib/search-log";
import { DELIVERY_LABEL, type DeliveryType } from "@/lib/delivery";
import { num } from "@/lib/format";
import {
  DELIVERY_FILTERS, PRICE_RANGES, SORTS, clearFilters, hasFilters, isPrice, listingUrl, toggleBrand, toggleDelivery,
  toggleRating, toggleSoldOut, withPage, withPrice, withSort, pageNumbers, type ListingQuery, type Slot,
} from "@/lib/listing";

function Check({ on }: { on: boolean }) {
  return (
    <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-md border text-[11px] ${on ? "border-brand-600 bg-brand-600 text-white" : "border-gray-300"}`}>
      {on ? "✓" : ""}
    </span>
  );
}

function Filters({ query, brandFacets }: { query: ListingQuery; brandFacets: BrandFacet[] }) {
  return (
    <div className="space-y-6 text-sm">
      {hasFilters(query) && (
        <div>
          <Link href={clearFilters(query)} className="text-xs text-gray-500 underline">필터 초기화</Link>
        </div>
      )}
      <div>
        <p className="mb-2.5 text-[15px] font-bold">배송</p>
        {DELIVERY_FILTERS.map((d) => (
          <Link key={d} href={toggleDelivery(query, d)} className="flex items-center gap-2 py-1 hover:text-brand-700">
            <Check on={query.delivery.includes(d)} />
            <span>{DELIVERY_LABEL[d as DeliveryType]}</span>
          </Link>
        ))}
      </div>
      {brandFacets.length > 0 && (
        <div>
          <p className="mb-2.5 text-[15px] font-bold">브랜드</p>
          {brandFacets.map((bf) => (
            <Link key={bf.brandId} href={toggleBrand(query, bf.brandId)} className="flex items-center gap-2 py-1 hover:text-brand-700">
              <Check on={query.brand.includes(bf.brandId)} />
              <span>{bf.name}</span>
              <span className="text-xs text-gray-400">{bf.count}</span>
            </Link>
          ))}
        </div>
      )}
      <div>
        <p className="mb-2.5 text-[15px] font-bold">가격</p>
        {PRICE_RANGES.map((pr) => (
          <Link key={pr.label} href={isPrice(query, pr.min, pr.max) ? withPrice(query, null, null) : withPrice(query, pr.min, pr.max)}
            className={`block py-1 hover:text-brand-700 ${isPrice(query, pr.min, pr.max) ? "font-bold text-brand-700" : ""}`}>
            {pr.label}
          </Link>
        ))}
        <form action={query.basePath} method="get" className="mt-2 flex items-center gap-1">
          {query.q != null && <input type="hidden" name="q" value={query.q} />}
          {query.categoryId != null && query.basePath === "/search" && <input type="hidden" name="categoryId" value={query.categoryId} />}
          <input type="hidden" name="sort" value={query.sort.toLowerCase()} />
          {query.delivery.map((d) => <input key={d} type="hidden" name="delivery" value={d} />)}
          {query.brand.map((b) => <input key={b} type="hidden" name="brand" value={b} />)}
          {query.rating != null && <input type="hidden" name="rating" value={query.rating} />}
          {query.excludeSoldOut && <input type="hidden" name="excludeSoldOut" value="true" />}
          <input type="number" name="minPrice" defaultValue={query.minPrice ?? ""} min="0" step="1000" placeholder="최소"
            className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs" />
          <span className="text-gray-400">~</span>
          <input type="number" name="maxPrice" defaultValue={query.maxPrice ?? ""} min="0" step="1000" placeholder="최대"
            className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs" />
          <button type="submit" className="shrink-0 rounded-lg bg-gray-900 px-3 py-2 text-xs font-bold text-white">적용</button>
        </form>
      </div>
      <div>
        <p className="mb-2.5 text-[15px] font-bold">별점</p>
        <Link href={toggleRating(query, 4)} className={`flex items-center gap-2 py-1 hover:text-brand-700 ${query.rating === 4 ? "font-bold text-brand-700" : ""}`}>
          <span className="stars"><span style={{ width: "80%" }}></span></span> 4점 이상
        </Link>
      </div>
      <div>
        <Link href={toggleSoldOut(query)} className="flex items-center gap-2 py-1 hover:text-brand-700">
          <Check on={query.excludeSoldOut} />
          품절 상품 제외
        </Link>
      </div>
    </div>
  );
}

/** 카테고리 목록 / 검색 결과 공통 화면 (Java product/listing) */
export function ListingView(props: {
  pageTitle: string;
  breadcrumb: CatNode[];
  chips: CatNode[];
  currentCategoryId: number | null;
  query: ListingQuery;
  result: SearchPage;
  slots: Slot[];
  brandFacets: BrandFacet[];
  popular: Popular[] | null;
  adultVerified: boolean;
}) {
  const { query, result } = props;
  const hasNext = result.page < result.totalPages;
  return (
    <main className="flex-1">
      <div className="container-page py-5 md:py-8">
        {/* 브레드크럼 / 제목 */}
        {props.breadcrumb.length > 0 && (
          <nav className="mb-1.5 flex flex-wrap items-center gap-1 text-xs text-gray-500 md:text-[13px]">
            <Link href="/" className="hover:underline">홈</Link>
            {props.breadcrumb.map((n) => (
              <span key={n.id} className="contents">
                <span>›</span>
                <Link href={`/category/${n.id}`} className="hover:underline">{n.name}</Link>
              </span>
            ))}
          </nav>
        )}
        <div className="mb-4 flex items-baseline gap-2 md:mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight md:text-[32px]">{props.pageTitle}</h1>
          <span className="text-sm text-gray-500">{num(result.total)}개</span>
        </div>

        {/* 하위·형제 카테고리 칩 */}
        {props.chips.length > 0 && (
          <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
            {props.chips.map((n) => (
              <Link key={n.id} href={`/category/${n.id}`}
                className={`shrink-0 rounded-full px-4 py-2 text-sm ring-1 ${props.currentCategoryId === n.id ? "bg-brand-600 font-bold text-white ring-brand-600" : "bg-white text-gray-800 ring-gray-200 hover:ring-brand-300"}`}>
                {n.name}
              </Link>
            ))}
          </div>
        )}

        <div className="md:flex md:gap-8">
          {/* 필터 (PC 사이드바) */}
          <aside className="card hidden w-60 shrink-0 self-start p-6 md:block" aria-label="필터">
            <Filters query={query} brandFacets={props.brandFacets} />
          </aside>

          <section className="min-w-0 flex-1">
            {/* 필터 (모바일: 접기) */}
            <details className="card mb-4 md:hidden" open={hasFilters(query)}>
              <summary className="cursor-pointer select-none px-5 py-3.5 text-sm font-bold">
                필터 {hasFilters(query) && <span className="text-brand-700">· 적용 중</span>}
              </summary>
              <div className="border-t border-gray-100 p-5">
                <Filters query={query} brandFacets={props.brandFacets} />
              </div>
            </details>

            {/* 정렬 */}
            <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 text-sm md:mx-0 md:mb-6 md:px-0">
              {SORTS.map(([s, label]) => (
                <Link key={s} href={withSort(query, s)}
                  className={`shrink-0 rounded-full px-4 py-2 ring-1 ${query.sort === s ? "bg-gray-900 font-bold text-white ring-gray-900" : "bg-white text-gray-800 ring-gray-200 hover:ring-gray-300"}`}>
                  {label}
                </Link>
              ))}
            </div>

            {/* 상품 그리드 */}
            {result.cards.length > 0 && (
              <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-5 md:gap-y-9 lg:grid-cols-4">
                {props.slots.map((slot, i) => (
                  <ProductCard key={(slot.ad ? "ad" : "p") + slot.card.productId + "-" + i} card={slot.card} href={slot.href} ad={slot.ad} adultVerified={props.adultVerified} />
                ))}
                {/* 모바일 무한 스크롤: 화면에 보이면 다음 페이지를 불러온다 */}
                {hasNext && <LoadMore nextUrl={listingUrl(query, { page: query.page + 1 })} adultVerified={props.adultVerified} />}
              </div>
            )}

            {result.cards.length === 0 && (
              <div className="card px-4 py-16 text-center">
                <svg className="mx-auto h-10 w-10 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <p className="mt-3 text-lg font-bold">조건에 맞는 상품이 없어요</p>
                <p className="mt-1 text-sm text-gray-500">검색어를 바꾸거나 필터를 줄여 보세요.</p>
                {props.popular && props.popular.length > 0 && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
                    <span className="text-gray-500">인기 검색어</span>
                    {props.popular.map((p) => (
                      <Link key={p.keyword} href={"/search?q=" + encodeURIComponent(p.keyword)} className="rounded-full bg-gray-100 px-3 py-1.5 hover:bg-brand-50 hover:text-brand-700">
                        {p.keyword}
                      </Link>
                    ))}
                  </div>
                )}
                {hasFilters(query) && <Link href={clearFilters(query)} className="btn-outline mt-4">필터 초기화</Link>}
              </div>
            )}

            {/* 페이지 번호 (PC) */}
            {result.totalPages > 1 && (
              <nav className="mt-10 hidden items-center justify-center gap-1 text-sm md:flex">
                {query.page > 1 && <Link href={withPage(query, query.page - 1)} className="rounded-lg px-4 py-2 text-gray-600 hover:bg-white">‹ 이전</Link>}
                {pageNumbers(query.page, result.totalPages).map((n) => (
                  <Link key={n} href={withPage(query, n)}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${n === query.page ? "bg-brand-600 font-bold text-white" : "text-gray-700 hover:bg-white"}`}>
                    {n}
                  </Link>
                ))}
                {hasNext && <Link href={withPage(query, query.page + 1)} className="rounded-lg px-4 py-2 text-gray-600 hover:bg-white">다음 ›</Link>}
              </nav>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
