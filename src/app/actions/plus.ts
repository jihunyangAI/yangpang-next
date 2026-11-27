"use server";

import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { cancelPlus, findMembership, joinPlus, undoCancelPlus } from "@/lib/membership";

/** 양팡플러스 가입·해지 (Java PlusController). 업무 규칙 위반은 알림으로 보여 주고 관리 화면으로 */
async function flashing(fn: () => Promise<string>) {
  try {
    await setFlash(await fn());
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
  }
  redirect("/my/plus");
}

export async function joinPlusAction() {
  const me = await requireMe();
  await flashing(async () => {
    const firstTime = (await findMembership(me.id)) == null;
    await joinPlus(me.id);
    return firstTime ? "양팡플러스에 가입했어요! 첫 달은 무료예요" : "양팡플러스에 다시 가입했어요 (월 회비 모의 청구)";
  });
}

export async function cancelPlusAction() {
  const me = await requireMe();
  await flashing(async () => {
    await cancelPlus(me.id);
    return "해지 신청이 완료되었어요. 다음 결제일 전까지는 혜택이 유지돼요";
  });
}

export async function undoCancelPlusAction() {
  const me = await requireMe();
  await flashing(async () => {
    await undoCancelPlus(me.id);
    return "해지 신청을 취소했어요";
  });
}
