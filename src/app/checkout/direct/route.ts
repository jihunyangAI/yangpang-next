import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { saveDraft } from "@/lib/checkout";

/** 상품 상세의 바로구매 (폼 POST) → 주문서. 로그인하지 않았으면 로그인 뒤 상품으로 돌아온다 */
export async function POST(req: Request) {
  const f = await req.formData();
  const vendorItemId = Number(f.get("vendorItemId"));
  const quantity = Math.max(1, Number(f.get("quantity")) || 1);
  const me = await getMe();
  if (!me) {
    const ref = req.headers.get("referer");
    let back = "/";
    try {
      if (ref) back = new URL(ref).pathname + new URL(ref).search;
    } catch {}
    redirect("/login?continue=" + encodeURIComponent(back));
  }
  await saveDraft({ items: [{ vendorItemId, quantity }], fromCart: false });
  redirect("/checkout");
}
