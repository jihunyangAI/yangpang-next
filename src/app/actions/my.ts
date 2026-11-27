"use server";

import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { requestTaxInvoice } from "@/lib/biz";

/** 비즈: 세금계산서 요청 (모의 발행) */
export async function taxInvoiceAction(orderNo: string, f: FormData) {
  const me = await requireMe();
  try {
    await requestTaxInvoice(me.id, orderNo, {
      businessNo: String(f.get("businessNo") ?? ""),
      companyName: String(f.get("companyName") ?? ""),
      ceoName: String(f.get("ceoName") ?? ""),
      email: String(f.get("email") ?? ""),
    });
    await setFlash("세금계산서를 요청했어요. 1시간 안에 발행돼요 (모의)");
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
  }
  redirect(`/my/orders/${orderNo}`);
}
