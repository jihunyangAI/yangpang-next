/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { now } from "@/lib/clock";
import { policies } from "@/lib/policy";
import { mySubscriptions } from "@/lib/subscriptions";
import { addressesOf } from "@/lib/checkout";
import { dayText } from "@/lib/delivery";
import { PAYMENT_METHODS, statusLabel } from "@/lib/order-status";
import { num } from "@/lib/format";
import { fmtDate } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { subAddressAction, subCancelAction, subCycleAction, subMethodAction, subQuantityAction, subSkipAction } from "@/app/actions/subscriptions";

export const metadata = { title: "정기배송 - YangPang" };

const METHODS = PAYMENT_METHODS.filter(([k]) => k !== "BANK");

/** 정기배송 관리 (기획서 MY-09) */
export default async function MySubscriptionsPage() {
  const me = await requireMe();
  const [rows, addresses, p, t, canceled] = await Promise.all([
    mySubscriptions(me.id),
    addressesOf(me.id),
    policies(),
    now(),
    sql`select id, canceled_at from subscription where member_id = ${me.id} and canceled_at is not null`,
  ]);
  const canceledAt = new Map(canceled.map((c) => [c.id as number, c.canceled_at as Date]));
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="subscriptions" />
        <section className="min-w-0 flex-1 text-sm">
          <h1 className="text-xl font-bold">정기배송</h1>
          <p className="mb-4 mt-1 text-xs text-gray-500">
            {"상품 금액 " + p.SUBSCRIPTION_DISCOUNT_PERCENT + "% 할인 · 배송 예정일 이틀 전에 자동으로 주문하고 등록한 수단으로 결제해요 (모의 결제, 실제 청구 없음)"}
          </p>

          {rows.length === 0 && (
            <div className="rounded-lg border border-gray-200 px-4 py-12 text-center text-gray-500">
              <p>정기배송 중인 상품이 없어요.</p>
              <p className="mt-1 text-xs">식품·생활용품·뷰티·유아동·반려동물·건강식품 상품 상세에서 &quot;정기배송&quot;을 고를 수 있어요.</p>
            </div>
          )}

          <ul className="space-y-4">
            {rows.map((s) => (
              <li key={s.id} className={`rounded-lg border bg-white p-4 ${s.active ? "border-gray-200" : "border-gray-100 opacity-60"}`}>
                <div className="flex gap-3">
                  <Link href={`/products/${s.productId}`} className="h-16 w-16 shrink-0 overflow-hidden rounded bg-gray-100">
                    <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className={`badge ${s.active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{s.active ? s.cycleWeeks + "주마다" : "해지됨"}</span>
                      <Link href={`/products/${s.productId}`} className="ml-1 font-semibold hover:underline">{s.productName}</Link>
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {s.optionText != null && <span>{s.optionText + " · "}</span>}
                      <span>{s.quantity + "개 · 회차마다 " + num(s.roundPrice) + "원 (할인 반영, 배송비 별도)"}</span>
                    </p>
                    {s.active ? (
                      <p className="mt-1 font-semibold text-arrival">{"다음 배송 " + dayText(s.nextDeliveryDate, t) + " 예정 · " + dayText(s.nextOrderDate, t) + " 자동 주문"}</p>
                    ) : (
                      <p className="mt-1 text-xs text-gray-500">{fmtDate(canceledAt.get(s.id) ?? null) + " 해지"}</p>
                    )}
                    {s.active && s.soldOut && <p className="mt-1 text-xs font-bold text-rose-600">지금 품절이에요. 주문일까지 재입고되지 않으면 그 회차는 건너뛰어요</p>}
                    {s.lastNote != null && <p className="mt-1 text-xs text-rose-600">{s.lastNote}</p>}
                    <p className="mt-1 text-xs text-gray-400">{"지금까지 " + s.rounds + "회 주문 · 건너뜀 " + s.skipped + "회 · " + s.addressText}</p>
                  </div>
                </div>

                {s.active && (
                  <div className="mt-3 grid gap-2 rounded-md bg-gray-50 p-3 text-xs md:grid-cols-2">
                    <form action={subCycleAction.bind(null, s.id)} className="flex items-center gap-2">
                      <span className="w-14 shrink-0 text-gray-500">주기</span>
                      <select name="cycle" className="input h-8 py-0 text-xs" aria-label="배송 주기" defaultValue={s.cycleWeeks}>
                        {[1, 2, 4].map((w) => <option key={w} value={w}>{w + "주마다"}</option>)}
                      </select>
                      <button className="shrink-0 text-brand-700 hover:underline">변경</button>
                    </form>
                    <form action={subQuantityAction.bind(null, s.id)} className="flex items-center gap-2">
                      <span className="w-14 shrink-0 text-gray-500">수량</span>
                      <input type="number" name="quantity" min={1} max={10} defaultValue={s.quantity} className="input h-8 py-0 text-xs" aria-label="수량" />
                      <button className="shrink-0 text-brand-700 hover:underline">변경</button>
                    </form>
                    <form action={subAddressAction.bind(null, s.id)} className="flex items-center gap-2">
                      <span className="w-14 shrink-0 text-gray-500">배송지</span>
                      <select name="addressId" className="input h-8 min-w-0 py-0 text-xs" aria-label="배송지" defaultValue={s.addressId ?? undefined}>
                        {addresses.map((a) => <option key={a.id} value={a.id}>{a.recipient + " · " + a.address1}</option>)}
                      </select>
                      <button className="shrink-0 text-brand-700 hover:underline">변경</button>
                    </form>
                    <form action={subMethodAction.bind(null, s.id)} className="flex items-center gap-2">
                      <span className="w-14 shrink-0 text-gray-500">결제</span>
                      <select name="method" className="input h-8 py-0 text-xs" aria-label="결제수단" defaultValue={s.method}>
                        {METHODS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                      </select>
                      <button className="shrink-0 text-brand-700 hover:underline">변경</button>
                    </form>
                    <div className="flex gap-2 md:col-span-2">
                      <form action={subSkipAction.bind(null, s.id)}><button className="btn-outline h-8 bg-white px-3 text-xs">이번 회차 건너뛰기</button></form>
                      <form action={subCancelAction.bind(null, s.id)}><button className="btn-outline h-8 bg-white px-3 text-xs text-rose-600">해지</button></form>
                    </div>
                  </div>
                )}

                {s.orders.length > 0 && (
                  <details className="mt-3 text-xs">
                    <summary className="cursor-pointer text-gray-500">{"최근 회차 주문 " + s.orders.length + "건"}</summary>
                    <ul className="mt-2 divide-y divide-gray-100">
                      {s.orders.map((o) => (
                        <li key={o.orderNo} className="flex items-center justify-between py-1.5">
                          <Link href={`/my/orders/${o.orderNo}`} className="hover:underline">
                            <span>{fmtDate(o.orderedAt)}</span> · <span className="font-mono">{o.orderNo}</span>
                          </Link>
                          <span><b>{statusLabel(o.status)}</b> · <span>{num(o.paidAmount) + "원"}</span></span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
