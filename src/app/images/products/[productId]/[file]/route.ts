import { photoUrl } from "@/lib/photos";
import { productSpec, productSvg } from "@/lib/product-svg";

/** 상품 이미지: 카테고리 사진이 있으면 그 사진으로 보내고(하루 기억), 없으면 그림(SVG) */
export async function GET(_req: Request, ctx: RouteContext<"/images/products/[productId]/[file]">) {
  const { productId, file } = await ctx.params;
  const id = Number(productId);
  const index = parseInt(file, 10);
  if (!Number.isFinite(id) || !Number.isFinite(index)) return new Response("not found", { status: 404 });
  const cache = "public, max-age=86400";
  const photo = await photoUrl(id, index);
  if (photo) return new Response(null, { status: 302, headers: { Location: photo, "Cache-Control": cache } });
  return new Response(productSvg(await productSpec(id, index)), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": cache },
  });
}
