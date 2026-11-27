"use server";

import { headers } from "next/headers";
import { runAuthed } from "@/lib/action";
import { linkCode } from "@/lib/partners";

/** 상품 상세의 "파트너스 링크" 버튼: 링크를 만들어 주소를 돌려준다 */
export async function createPartnersLink(productId: number, back: string) {
  return runAuthed(back, async (me) => {
    const code = await linkCode(me.id, productId);
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return { url: `${proto}://${host}/p/${code}` };
  });
}
