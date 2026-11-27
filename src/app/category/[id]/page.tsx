import { notFound } from "next/navigation";
import { ListingView } from "@/components/ListingView";
import { getMe } from "@/lib/auth";
import { categoryPath, findCategory, selfAndDescendantIds } from "@/lib/categories";
import { brandFacets, parseListing, runListing } from "@/lib/listing";
import { popularKeywords } from "@/lib/search-log";

export async function generateMetadata({ params }: PageProps<"/category/[id]">) {
  const node = await findCategory(Number((await params).id));
  return { title: (node?.name ?? "카테고리") + " - YangPang" };
}

/** 카테고리 목록 (기획서 D-05~D-07) */
export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[id]">) {
  const id = Number((await params).id);
  const node = await findCategory(id);
  if (!node) notFound();
  const me = await getMe();
  const query = parseListing(`/category/${id}`, await searchParams, id);
  const { cond, result, slots } = await runListing(query, await selfAndDescendantIds(id));
  // 하위 카테고리가 있으면 하위를, 없으면 형제 카테고리를 칩으로
  const parent = node.children.length === 0 && node.parentId != null ? await findCategory(node.parentId) : null;
  const chips = parent ? parent.children : node.children;
  const [facets, popular, breadcrumb] = await Promise.all([
    brandFacets(cond, 15),
    result.cards.length === 0 ? popularKeywords(8) : Promise.resolve(null),
    categoryPath(id),
  ]);
  return (
    <ListingView
      pageTitle={node.name}
      breadcrumb={breadcrumb}
      chips={chips}
      currentCategoryId={id}
      query={query}
      result={result}
      slots={slots}
      brandFacets={facets}
      popular={popular}
      adultVerified={me?.adultVerified ?? false}
    />
  );
}
