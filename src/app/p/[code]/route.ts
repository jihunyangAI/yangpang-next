import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { visitLink, COOKIE_HOURS } from "@/lib/partners";

/** 파트너스 링크 방문: 클릭 수 +1, 24시간 쿠키, 상품으로 이동 */
export async function GET(_req: Request, ctx: RouteContext<"/p/[code]">) {
  const { code } = await ctx.params;
  const productId = await visitLink(code);
  if (productId == null) redirect("/");
  (await cookies()).set("yp_aff", code, { path: "/", maxAge: COOKIE_HOURS * 3600, sameSite: "lax", httpOnly: true });
  redirect(`/products/${productId}`);
}
