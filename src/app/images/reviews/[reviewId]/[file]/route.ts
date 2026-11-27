import { reviewPhotoSvg } from "@/lib/product-svg";

/** 가짜 리뷰 사진 */
export async function GET(_req: Request, ctx: RouteContext<"/images/reviews/[reviewId]/[file]">) {
  const { reviewId, file } = await ctx.params;
  return new Response(reviewPhotoSvg(Number(reviewId), parseInt(file, 10) || 1), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
