import { ListingView } from "@/components/ListingView";
import { getMe } from "@/lib/auth";
import { findCategory, selfAndDescendantIds } from "@/lib/categories";
import { brandFacets, hasFilters, parseListing, runListing } from "@/lib/listing";
import { logSearch, popularKeywords } from "@/lib/search-log";
import { recordSearchEvent } from "@/lib/events";
import { after } from "next/server";

export async function generateMetadata({ searchParams }: PageProps<"/search">) {
  const q = (await searchParams).q;
  const k = typeof q === "string" ? q.trim() : "";
  return { title: (k ? `'${k}' 검색 결과` : "전체 상품") + " - YangPang" };
}

/** 검색 결과 (기획서 S-01) */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const me = await getMe();
  const query = parseListing("/search", sp);
  const ids = query.categoryId != null ? await selfAndDescendantIds(query.categoryId) : [];
  const { cond, result, slots } = await runListing(query, ids);
  const [facets, popular, cat] = await Promise.all([
    brandFacets(cond, 15),
    result.cards.length === 0 ? popularKeywords(8) : Promise.resolve(null),
    findCategory(query.categoryId),
  ]);
  if (query.q && query.page === 1 && !hasFilters(query)) {
    after(async () => {
      await recordSearchEvent(me?.id, query.q!);
      await logSearch(me?.id ?? null, query.q!, result.total);
    });
  }
  return (
    <ListingView
      pageTitle={query.q ? `'${query.q}' 검색 결과` : "전체 상품"}
      breadcrumb={[]}
      chips={cat?.children ?? []}
      currentCategoryId={null}
      query={query}
      result={result}
      slots={slots}
      brandFacets={facets}
      popular={popular}
      adultVerified={me?.adultVerified ?? false}
    />
  );
}
