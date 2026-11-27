"use server";

import { requireMe } from "@/lib/auth";
import { flashRedirect, optStr, str } from "@/lib/form-action";
import { askCs, faqViewed } from "@/lib/cs";

export async function askCsAction(f: FormData) {
  const me = await requireMe();
  await flashRedirect(
    () => askCs(me.id, optStr(f, "category"), optStr(f, "orderNo"), str(f, "title"), str(f, "content")),
    "문의를 접수했어요. 답변이 달리면 알림으로 알려 드려요",
    (id) => `/cs/inquiries/${id}`,
  );
}

/** FAQ를 펼친 수 */
export async function faqViewedAction(id: number) {
  await faqViewed(id);
}
