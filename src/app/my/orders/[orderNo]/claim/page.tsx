/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { claimForm, CLAIM_TYPES, type ClaimType } from "@/lib/my-claims";
import { CLAIM_TYPE_LABEL, PICKUP_LABEL, REASONS } from "@/lib/claims";
import { DELIVERY_LABEL, type DeliveryType } from "@/lib/delivery";
import { failBack } from "@/lib/form-action";
import { policies } from "@/lib/policy";
import { num } from "@/lib/format";
import { MyNav } from "@/components/MyNav";
import { claimAction } from "@/app/actions/claims";

export const metadata = { title: "취소·반품·교환 신청 - YangPang" };

/** 취소·반품·교환 신청 (기획서 MY-03) */
export default async function ClaimFormPage({ params, searchParams }: PageProps<"/my/orders/[orderNo]/claim">) {
  const me = await requireMe();
  const { orderNo } = await params;
  const sp = await searchParams;
  const type = sp.type as ClaimType;
  if (!CLAIM_TYPES.includes(type)) notFound();
  const preselected = sp.item ? Number(sp.item) : null;
  let d: Awaited<ReturnType<typeof claimForm>>;
  try {
    d = await claimForm(me.id, orderNo, type, preselected);
  } catch (e) {
    return failBack(e, `/my/orders/${orderNo}`);
  }
  if (!d) notFound();
  const p = await policies();
  const reasons = type === "CANCEL" ? REASONS.filter(([k]) => ["CHANGE_OF_MIND", "WRONG_OPTION", "DELAYED"].includes(k)) : REASONS;
  const label = CLAIM_TYPE_LABEL[type];
  const ex = type === "EXCHANGE";
  const shown = ex ? d.eligible.filter((i) => i.id === d!.exchangeItem!.id) : d.eligible;

  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="claims" />
        <section className="min-w-0 max-w-2xl flex-1 text-sm">
          <h1 className="mb-1 text-xl font-bold">{label + " 신청"}</h1>
          <p className="mb-4 text-gray-500">주문번호 <span className="font-mono">{d.order.order_no}</span></p>

          <form action={claimAction.bind(null, d.order.order_no)} className="space-y-5">
            <input type="hidden" name="type" value={type} />

            {d.pendingPayment && (
              <div className="rounded-md bg-yellow-50 p-3 text-yellow-800">입금 전 주문이라 주문 전체가 취소되고 차감된 재고가 돌아갑니다. 환불할 금액은 없어요.</div>
            )}

            {/* 상품 선택 */}
            <div className="rounded-lg border border-gray-200">
              <p className="border-b border-gray-100 px-4 py-3 font-bold">{ex ? "교환할 상품" : "상품 선택"}</p>
              {shown.map((i) => (
                <label key={i.id} className="flex items-center gap-3 border-b border-gray-50 px-4 py-3 last:border-0">
                  <input type={ex ? "radio" : "checkbox"} name="items" value={i.id} defaultChecked={preselected == null || preselected === i.id || ex}
                    disabled={d!.pendingPayment} className="h-4 w-4 accent-brand-600" />
                  <img src={i.image_url ?? ""} alt="" className="h-12 w-12 rounded object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1">{i.product_name}</span>
                    <span className="text-xs text-gray-500">{(i.option_text ?? "단일 상품") + " · " + i.quantity + "개 · " + (DELIVERY_LABEL[i.delivery_type as DeliveryType] ?? i.delivery_type)}</span>
                  </span>
                  <b>{num(i.line_amount - i.discount_amount) + "원"}</b>
                </label>
              ))}
            </div>

            {/* 교환 옵션 */}
            {ex && (
              <div className="rounded-lg border border-gray-200 p-4">
                <p className="mb-2 font-bold">교환받을 옵션 <span className="font-normal text-gray-500">{"(현재: " + (d.exchangeItem!.option_text ?? "단일 상품") + ")"}</span></p>
                <div className="flex flex-wrap gap-2">
                  {d.exchangeOptions.map((o) => (
                    <label key={o.vendorItemId} className={`flex items-center gap-1.5 rounded-md border border-gray-200 px-3 py-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 ${o.soldOut ? "opacity-40" : ""}`}>
                      <input type="radio" name="exchangeVendorItemId" value={o.vendorItemId} disabled={o.soldOut} className="accent-brand-600" />
                      <span>{o.optionText + (o.soldOut ? " (품절)" : "")}</span>
                    </label>
                  ))}
                </div>
                {d.exchangeOptions.length === 0 && <p className="text-gray-500">같은 가격의 다른 옵션이 없어 교환할 수 없어요. 반품 후 다시 주문해 주세요.</p>}
              </div>
            )}

            {/* 사유 */}
            <div className="rounded-lg border border-gray-200 p-4">
              <p className="mb-2 font-bold">사유</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {reasons.map(([k, rl, fault], idx) => (
                  <label key={k} className="flex items-center gap-2 rounded-md border border-gray-200 px-3 py-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                    <input type="radio" name="reason" value={k} defaultChecked={idx === 0} className="accent-brand-600" />
                    <span>{rl}</span>
                    {type !== "CANCEL" && (
                      <span className={`ml-auto text-xs ${fault === "SELLER" ? "text-arrival" : "text-gray-400"}`}>{fault === "SELLER" ? "판매자 부담" : "고객 부담"}</span>
                    )}
                  </label>
                ))}
              </div>
              <textarea name="detail" rows={2} maxLength={500} className="input mt-3" placeholder="자세한 내용 (선택)"></textarea>
            </div>

            {/* 회수 방법 */}
            {type !== "CANCEL" && (
              <div className="rounded-lg border border-gray-200 p-4">
                <p className="mb-2 font-bold">회수 방법</p>
                <div className="flex gap-2">
                  {Object.entries(PICKUP_LABEL).map(([k, pl], idx) => (
                    <label key={k} className="flex items-center gap-2 rounded-md border border-gray-200 px-3 py-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                      <input type="radio" name="pickup" value={k} defaultChecked={idx === 0} className="accent-brand-600" />
                      <span>{pl}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-gray-500">주문 배송지에서 회수해요 (시뮬레이터 기준: 접수 12시간 뒤 회수 시작, 12시간 뒤 회수 완료, 6시간 뒤 검수 완료)</p>
              </div>
            )}

            <div className="rounded-md bg-gray-50 p-4 text-xs leading-relaxed text-gray-600">
              {type === "CANCEL" ? (
                <p>출고 전 상품은 바로 취소되고 결제 금액이 환불돼요. 주문의 모든 상품을 취소하면 배송비도 함께 환불돼요.</p>
              ) : (
                <>
                  <p>{`· 고객 부담 사유: 양팡배송 상품 반품비 ${num(p.SHIPPING_FEE)}원(양팡플러스 회원 무료), 양팡직구 해외 반송비 ${num(p.GLOBAL_RETURN_FEE)}원, 판매자배송 상품은 판매자 배송비. 교환은 왕복 배송비.`}</p>
                  <p>· 판매자 부담 사유(불량·파손·오배송·지연): 반품비 없음.</p>
                  <p>· 반품 환불은 검수가 끝나면 원결제수단(모의)으로 처리돼요. 신선식품은 반품·교환이 안 돼요.</p>
                </>
              )}
            </div>

            <div className="flex gap-2">
              <Link href={`/my/orders/${d.order.order_no}`} className="btn-outline flex-1">돌아가기</Link>
              <button type="submit" className="btn-primary flex-1">{label + " 신청하기"}</button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
