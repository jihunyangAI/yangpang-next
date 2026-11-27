"use server";

import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { checkIn } from "@/lib/attendance";
import { num } from "@/lib/format";

/** 출석하기 (Java EventController.checkIn) */
export async function checkInAction() {
  const me = await requireMe();
  try {
    const r = await checkIn(me.id);
    await setFlash(`출석 완료! ${num(r.reward)}원 적립` + (r.bonus ? ` (${r.streak}일 연속 보너스 포함)` : ` · ${r.streak}일 연속`));
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
  }
  redirect("/attendance");
}
