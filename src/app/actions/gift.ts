"use server";

import { notFound, redirect } from "next/navigation";
import { BusinessError, setFlash } from "@/lib/flash";
import { acceptGift, giftView } from "@/lib/gifts";

/** 선물 받는 분의 배송지 입력 (로그인 없이, 토큰이 열쇠) */
export async function acceptGiftAction(token: string, f: FormData) {
  if (!(await giftView(token))) notFound();
  const s = (k: string) => {
    const v = f.get(k);
    return v == null ? null : String(v);
  };
  try {
    await acceptGift(token, {
      zipcode: s("zipcode") ?? "",
      address1: s("address1") ?? "",
      address2: s("address2"),
      entranceType: s("entranceType") ?? "FREE",
      entranceNote: s("entranceNote"),
      requestNote: s("requestNote"),
    });
    await setFlash("배송지를 받았어요. 곧 출고할게요");
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
  }
  redirect(`/gift/${encodeURIComponent(token)}`);
}
