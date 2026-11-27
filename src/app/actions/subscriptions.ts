"use server";

import { requireMe } from "@/lib/auth";
import { now } from "@/lib/clock";
import { dayText } from "@/lib/delivery";
import { flashRedirect, int, optInt, optStr, str } from "@/lib/form-action";
import { methodLabel } from "@/lib/order-status";
import { cancelSubscription, changeCycle, changeSubAddress, changeSubMethod, changeSubQuantity, skipNext, subscribe } from "@/lib/subscriptions";

const LIST = "/my/subscriptions";

export async function subscribeAction(f: FormData) {
  const me = await requireMe();
  await flashRedirect(
    () => subscribe(me.id, int(f, "vendorItemId"), int(f, "quantity"), int(f, "cycle"), optInt(f, "addressId"), str(f, "method") || "YANGPAY", optStr(f, "customsCode")),
    "정기배송을 시작했어요. 첫 회차를 바로 주문·결제했어요 (모의)",
    LIST,
  );
}

export async function subCycleAction(id: number, f: FormData) {
  const me = await requireMe();
  const cycle = int(f, "cycle");
  await flashRedirect(() => changeCycle(me.id, id, cycle), `배송 주기를 ${cycle}주로 바꿨어요`, LIST);
}

export async function subQuantityAction(id: number, f: FormData) {
  const me = await requireMe();
  const q = int(f, "quantity");
  await flashRedirect(() => changeSubQuantity(me.id, id, q), `다음 회차부터 ${q}개씩 보내요`, LIST);
}

export async function subAddressAction(id: number, f: FormData) {
  const me = await requireMe();
  await flashRedirect(() => changeSubAddress(me.id, id, optInt(f, "addressId")), "배송지를 바꿨어요", LIST);
}

export async function subMethodAction(id: number, f: FormData) {
  const me = await requireMe();
  const m = str(f, "method");
  await flashRedirect(() => changeSubMethod(me.id, id, m), `결제수단을 ${methodLabel(m)}(으)로 바꿨어요`, LIST);
}

export async function subSkipAction(id: number) {
  const me = await requireMe();
  const t = await now();
  await flashRedirect(() => skipNext(me.id, id), (next) => `이번 회차를 건너뛰었어요. 다음 배송은 ${dayText(next, t)} 예정이에요`, LIST);
}

export async function subCancelAction(id: number) {
  const me = await requireMe();
  await flashRedirect(() => cancelSubscription(me.id, id), "정기배송을 해지했어요. 이미 주문된 회차는 그대로 배송돼요", LIST);
}
