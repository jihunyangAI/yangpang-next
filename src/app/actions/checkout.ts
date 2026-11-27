"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { offersByIds, offerSoldOut } from "@/lib/offers";
import { clearDraft, loadDraft, parseNum, saveDraft, selectionOf } from "@/lib/checkout";
import { pay, placeOrder } from "@/lib/orders";
import { removeVendorItems } from "@/lib/cart";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/order-status";

/** 장바구니에서 선택한 상품으로 주문서 만들기 */
export async function startCheckoutFromCart() {
  const me = await requireMe();
  const rows = await sql`select vendor_item_id, quantity from cart_item where member_id = ${me.id} and selected order by created_at desc, id desc`;
  const offers = await offersByIds(rows.map((r) => r.vendor_item_id));
  const items = rows
    .filter((r) => {
      const o = offers.get(r.vendor_item_id);
      return o && !offerSoldOut(o);
    })
    .map((r) => ({ vendorItemId: r.vendor_item_id as number, quantity: r.quantity as number }));
  if (items.length === 0) {
    await setFlash("구매할 상품을 선택해 주세요");
    redirect("/cart");
  }
  await saveDraft({ items, fromCart: true });
  redirect("/checkout");
}

/** 결제하기 → 주문 생성(입금대기, 쿠폰·캐시 사용, 재고 차감) → 모의 결제 화면 */
export async function placeOrderAction(formData: FormData) {
  const me = await requireMe();
  const draft = await loadDraft();
  if (!draft) redirect("/cart");
  const get = (k: string) => {
    const v = formData.get(k);
    return v == null ? null : String(v);
  };
  const keys = [...formData.keys()];
  const back = () => {
    const p = new URLSearchParams();
    for (const k of keys) if (!k.startsWith("$") && k !== "agree" && k !== "expectedAmount") p.set(k, get(k) ?? "");
    return "/checkout?" + p.toString();
  };
  let target: string;
  try {
    if (get("agree") !== "true") throw new BusinessError("주문 내용 확인 및 결제 진행에 동의해 주세요");
    const gift = get("gift") === "true";
    const addressId = parseNum(get("addressId"));
    if (!gift && addressId == null) throw new BusinessError("배송지를 추가해 주세요");
    const method = (PAYMENT_METHODS.some(([k]) => k === get("method")) ? get("method") : "YANGPAY") as PaymentMethod;
    const order = await placeOrder({
      memberId: me.id,
      plusMember: me.isPlus,
      addressId,
      requestNote: get("requestNote"),
      lines: draft.items,
      selection: selectionOf(get, keys),
      expectedAmount: parseNum(get("expectedAmount")),
      gift: gift ? { senderName: me.name, recipientName: get("giftName") ?? "", recipientPhone: get("giftPhone") ?? "", message: get("giftMessage") } : null,
      customsCode: get("customsCode"),
      installDate: get("installDate"),
      affiliateCode: (await cookies()).get("yp_aff")?.value ?? null,
    });
    // 쿠폰·캐시로 전액 결제한 경우에도 같은 모의 결제 단계를 거친다 (0원 승인)
    target = `/checkout/pay/${order.orderNo}?method=${order.paidAmount === 0 ? "YANGPAY" : method}`;
  } catch (e) {
    if (e instanceof BusinessError) {
      await setFlash(e.message);
      redirect(back());
    }
    throw e;
  }
  redirect(target);
}

/** 모의 결제 결과 */
export async function payAction(orderNo: string, formData: FormData) {
  const me = await requireMe();
  const method = String(formData.get("method") ?? "YANGPAY") as PaymentMethod;
  const result = String(formData.get("result") ?? "") as "APPROVED" | "FAILED" | "PENDING";
  try {
    // 무통장입금이 아니면 '입금 대기'를 고를 수 없다
    if (result === "PENDING" && method !== "BANK") throw new BusinessError("입금 대기는 무통장입금에서만 선택할 수 있습니다");
    if (!["APPROVED", "FAILED", "PENDING"].includes(result)) throw new BusinessError("결제 결과를 골라 주세요");
    await pay(me.id, orderNo, method, result);
  } catch (e) {
    if (e instanceof BusinessError) {
      await setFlash(e.message);
      redirect(`/checkout/pay/${orderNo}?method=${method}`);
    }
    throw e;
  }
  if (result === "FAILED") {
    await setFlash("결제가 실패했어요. 다시 시도해 주세요 (모의 결제)");
    redirect("/checkout");
  }
  const draft = await loadDraft();
  if (draft?.fromCart) await removeVendorItems(me.id, draft.items.map((i) => i.vendorItemId));
  await clearDraft();
  revalidatePath("/", "layout");
  redirect(`/orders/${orderNo}/complete`);
}
