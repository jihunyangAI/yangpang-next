import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { adClick } from "@/lib/ads";

/** 검색 광고 클릭: 서명 확인 → 한 번만 모의 과금 → 상품으로 이동 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const me = await getMe();
  const productId = await adClick(Number(p.get("k")), Number(p.get("c")), Number(p.get("t")), p.get("n"), p.get("s"), me?.id ?? null);
  redirect(productId == null ? "/" : `/products/${productId}`);
}
