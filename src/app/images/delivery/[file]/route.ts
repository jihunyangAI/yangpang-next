import { deliveryPhotoSvg } from "@/lib/product-svg";

/** 가짜 배송 완료 사진 (문 앞에 놓인 상자 그림) */
export async function GET(_req: Request, ctx: RouteContext<"/images/delivery/[file]">) {
  const { file } = await ctx.params;
  return new Response(deliveryPhotoSvg(parseInt(file, 10) || 0), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
