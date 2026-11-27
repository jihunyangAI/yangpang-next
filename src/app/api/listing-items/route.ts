import { parseListing, runListing, listingUrl } from "@/lib/listing";
import { selfAndDescendantIds } from "@/lib/categories";

/** 모바일 무한 스크롤: 목록 주소(/search?..., /category/{id}?...)의 다음 페이지 상품만 */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  if (!raw.startsWith("/")) return Response.json({ slots: [], next: null });
  const u = new URL(raw, "http://local");
  const sp: Record<string, string[]> = {};
  u.searchParams.forEach((v, k) => (sp[k] = [...(sp[k] ?? []), v]));
  const cat = u.pathname.match(/^\/category\/(\d+)$/);
  const q = cat ? parseListing(u.pathname, sp, Number(cat[1])) : parseListing("/search", sp);
  const ids = q.categoryId != null ? await selfAndDescendantIds(q.categoryId) : [];
  const { result, slots } = await runListing(q, ids);
  return Response.json({ slots, next: result.page < result.totalPages ? listingUrl(q, { page: q.page + 1 }) : null });
}
