/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { myOrderDetail } from "@/lib/my-orders";
import { lastBusinessInfo, supplyAmount, taxInvoiceForOrder, taxRequestable, TAX_STATUS_LABEL } from "@/lib/biz";
import { DELIVERY_LABEL, type DeliveryType } from "@/lib/delivery";
import { ENTRANCE_LABEL } from "@/lib/checkout";
import { GIFT_STATUS_LABEL, maskedGiftPhone } from "@/lib/gifts";
import { maskCustomsCode } from "@/lib/orders";
import { methodLabel, statusLabel, step } from "@/lib/order-status";
import { num } from "@/lib/format";
import { fmtDateTime, fmtDay } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { CopyButton } from "@/components/client/CopyButton";
import { taxInvoiceAction } from "@/app/actions/my";

export const metadata = { title: "주문 상세 - YangPang" };

const STEPS: [string, number][] = [
  ["결제완료", 1],
  ["상품준비중", 2],
  ["출고완료", 3],
  ["배송중", 4],
  ["배송완료", 5],
];

/** 주문 상세·배송 조회 (기획서 MY-02) */
export default async function OrderDetailPage({ params }: PageProps<"/my/orders/[orderNo]">) {
  const me = await requireMe();
  const { orderNo } = await params;
  const d = await myOrderDetail(me.id, orderNo);
  if (!d) notFound();
  const o = d.order;
  const s = step(o.status);
  const giftWaiting = o.gift_waiting as boolean;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const base = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const tax = me.isBiz ? await taxInvoiceForOrder(o.id) : null;
  const bizInfo = me.isBiz ? await lastBusinessInfo(me.id) : null;
  const g = d.gift;

  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="orders" />
        <section className="min-w-0 flex-1 space-y-4 text-sm">
          <div>
            <h1 className="text-xl font-bold">주문 상세</h1>
            <p className="mt-1 text-gray-500">
              <span>{fmtDateTime(o.ordered_at)}</span> 주문 · 주문번호 <span className="font-mono">{o.order_no}</span>
              {o.subscription_id != null && <Link href="/my/subscriptions" className="badge ml-1 bg-emerald-50 text-emerald-700">정기배송 주문</Link>}
              {g && <span className="badge ml-1 bg-rose-50 text-rose-700">🎁 선물</span>}
            </p>
          </div>

          {/* 선물: 받는 분 배송지 입력 대기 */}
          {g && g.status === "WAITING" && giftWaiting && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4">
              <p className="font-bold text-rose-800">받는 분이 배송지를 입력하면 출고돼요</p>
              <p className="mt-1 text-xs text-rose-700">
                {g.recipient_name}님({maskedGiftPhone(g.recipient_phone)})께 문자로 링크를 보냈다고 가정해요 (모의). {fmtDateTime(g.expires_at)}까지 입력하지 않으면 자동으로 취소·환불돼요
              </p>
              <div className="mt-3 flex gap-2">
                <input readOnly value={`${base}/gift/${g.token}`} className="input h-9 min-w-0 flex-1 bg-white font-mono text-xs" aria-label="선물 링크" />
                <CopyButton text={`${base}/gift/${g.token}`} className="btn-outline h-9 shrink-0 bg-white px-3 text-xs" />
              </div>
            </div>
          )}

          {/* 배송 진행 단계 */}
          <div className="rounded-lg border border-gray-200 p-5">
            <p className={`text-lg font-bold ${s < 0 ? "text-gray-400" : "text-arrival"}`}>
              <span>{statusLabel(o.status)}</span>
              {s >= 1 && s < 5 && !giftWaiting && <span className="text-base font-semibold"> · {fmtDay(o.items[0]?.promised_date)} 도착 예정</span>}
              {giftWaiting && s >= 1 && <span className="text-base font-semibold text-rose-700"> · 선물 배송지 입력 대기</span>}
            </p>
            {s >= 1 && (
              <ol className="mt-4 grid grid-cols-5 gap-1 text-center text-xs">
                {STEPS.map(([label, st]) => (
                  <li key={label}>
                    <div className={`h-1.5 rounded-full ${s >= st ? "bg-brand-600" : "bg-gray-200"}`}></div>
                    <p className={`mt-1.5 ${s >= st ? "font-semibold text-gray-900" : "text-gray-400"}`}>{label}</p>
                  </li>
                ))}
              </ol>
            )}
            {o.status === "PENDING_PAYMENT" && d.payment?.virtual_account && (
              <p className="mt-3 text-gray-600">
                입금 계좌: <b>{d.payment.virtual_account}</b> · 기한 <span>{fmtDateTime(d.payment.deposit_deadline)}</span>
              </p>
            )}
          </div>

          {/* 주문 상품 */}
          <div className="rounded-lg border border-gray-200">
            <p className="border-b border-gray-100 px-4 py-3 font-bold">주문 상품</p>
            <ul className="divide-y divide-gray-100">
              {o.items.map((i) => {
                const is = step(i.status);
                return (
                  <li key={i.id} className="flex gap-3 px-4 py-3">
                    <Link href={`/products/${i.product_id}`} className="h-16 w-16 shrink-0 overflow-hidden rounded bg-gray-100">
                      <img src={i.image_url ?? ""} alt="" className="h-full w-full object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/products/${i.product_id}`} className="line-clamp-2 hover:underline">{i.product_name}</Link>
                      <p className="text-xs text-gray-500">
                        {i.option_text && <span>{i.option_text} · </span>}
                        <span>{i.quantity}개 · {DELIVERY_LABEL[i.delivery_type as DeliveryType]}</span>
                      </p>
                      <p className="mt-1 text-xs">
                        <b className={is < 0 ? "text-gray-400" : "text-arrival"}>{statusLabel(i.status)}</b>
                        {i.delivered_at && <span className="text-gray-500"> · {fmtDateTime(i.delivered_at)} 도착</span>}
                        {!i.delivered_at && is >= 1 && !giftWaiting && <span className="text-gray-500"> · {fmtDay(i.promised_date)} 도착 예정</span>}
                        {i.delivery_photo_url && (
                          <a href={i.delivery_photo_url} target="_blank" className="ml-1 text-brand-700 underline">📷 배송 사진</a>
                        )}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                        {(i.status === "PAID" || i.status === "PREPARING") && (
                          <Link href={`/my/orders/${o.order_no}/claim?type=CANCEL&item=${i.id}`} className="rounded border border-gray-300 px-2 py-1 hover:bg-gray-50">주문 취소</Link>
                        )}
                        {(i.status === "DELIVERED" || i.status === "CONFIRMED") && (
                          <Link href={`/my/reviews/new?orderItem=${i.id}`} className="rounded border border-brand-600 px-2 py-1 text-brand-700 hover:bg-brand-50">리뷰 쓰기</Link>
                        )}
                        {i.status === "DELIVERED" && i.delivery_type !== "FRESH" && (
                          <>
                            <Link href={`/my/orders/${o.order_no}/claim?type=RETURN&item=${i.id}`} className="rounded border border-gray-300 px-2 py-1 hover:bg-gray-50">반품 신청</Link>
                            {i.option_text && (
                              <Link href={`/my/orders/${o.order_no}/claim?type=EXCHANGE&item=${i.id}`} className="rounded border border-gray-300 px-2 py-1 hover:bg-gray-50">교환 신청</Link>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <b className="shrink-0">{num(i.line_amount)}원</b>
                  </li>
                );
              })}
            </ul>
            {o.status === "PENDING_PAYMENT" && (
              <div className="border-t border-gray-100 px-4 py-3">
                <Link href={`/my/orders/${o.order_no}/claim?type=CANCEL`} className="btn-outline">주문 전체 취소</Link>
              </div>
            )}
            {(o.refunded_amount) > 0 && (
              <p className="border-t border-gray-100 px-4 py-3 text-xs text-arrival">
                환불 완료 {num(o.refunded_amount)}원 (모의) · 자세한 내용은 취소·반품·교환 내역에서 확인하세요
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* 배송지 */}
            <div className="rounded-lg border border-gray-200 p-4">
              <p className="mb-2 font-bold">
                받는 사람 {g && <span className="text-xs font-normal text-rose-700">· 선물 {GIFT_STATUS_LABEL[g.status]}</span>}
              </p>
              {g ? (
                <>
                  <p>{g.recipient_name} · {maskedGiftPhone(g.recipient_phone)}</p>
                  {giftWaiting ? <p className="text-gray-500">받는 분이 배송지를 입력하기 전이에요</p> : <p className="text-gray-600">받는 분이 입력한 주소로 보내요 (보내는 분께는 주소를 보여 주지 않아요)</p>}
                  {g.message && <p className="mt-1 rounded bg-gray-50 px-2 py-1 text-xs text-gray-600">“{g.message}”</p>}
                </>
              ) : (
                <>
                  <p>{o.recipient as string} · {o.recipient_phone as string}</p>
                  <p className="text-gray-600">({o.zipcode as string}) {o.address1 as string} {(o.address2) ?? ""}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {ENTRANCE_LABEL[o.entrance_type as string]}
                    {o.request_note ? ` · ${o.request_note}` : ""}
                  </p>
                </>
              )}
            </div>
            {/* 결제 */}
            <div className="rounded-lg border border-gray-200 p-4">
              <p className="mb-2 font-bold">결제 정보 <span className="text-xs font-normal text-gray-400">(모의 결제)</span></p>
              <dl className="space-y-1">
                <div className="flex justify-between"><dt className="text-gray-500">상품금액</dt><dd>{num(o.total_product_amount)}원</dd></div>
                {(o.coupon_discount) > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">{o.subscription_id != null ? "정기배송 할인" : "쿠폰 할인"}</dt>
                    <dd className="text-sale">-{num(o.coupon_discount)}원</dd>
                  </div>
                )}
                {(o.cash_used) > 0 && (
                  <div className="flex justify-between"><dt className="text-gray-500">양팡캐시</dt><dd className="text-sale">-{num(o.cash_used)}원</dd></div>
                )}
                <div className="flex justify-between"><dt className="text-gray-500">배송비</dt><dd>{num(o.shipping_fee)}원</dd></div>
                <div className="flex justify-between border-t border-gray-100 pt-1 font-bold"><dt>결제금액</dt><dd>{num(o.paid_amount)}원</dd></div>
                {d.payment && (
                  <div className="flex justify-between text-xs text-gray-500"><dt>결제수단</dt><dd>{methodLabel(d.payment.method)}</dd></div>
                )}
              </dl>
            </div>
          </div>

          {o.install_date && (
            <p className="rounded-lg border border-gray-200 px-4 py-3 text-xs text-gray-600">
              🔧 방문 설치일 <b>{fmtDay(o.install_date)}</b> · 기사님이 방문해 조립·설치해요 (모의)
            </p>
          )}
          {o.customs_code && (
            <p className="rounded-lg border border-gray-200 px-4 py-3 text-xs text-gray-600">
              🌏 개인통관고유부호 <b className="font-mono">{maskCustomsCode(o.customs_code)}</b> · 해외 배송 상품은 통관 후 국내 배송돼요 (모의)
            </p>
          )}

          {/* 비즈: 세금계산서 (모의) */}
          {me.isBiz && (
            <div className="rounded-lg border border-gray-200 p-4">
              <p className="mb-2 font-bold">세금계산서 <span className="text-xs font-normal text-gray-400">(비즈 회원 · 모의 발행)</span></p>
              {tax ? (
                <dl className="space-y-1 text-xs">
                  <div className="flex justify-between"><dt className="text-gray-500">상태</dt><dd><b>{TAX_STATUS_LABEL[tax.status]}</b>{tax.invoice_no && <span className="font-mono"> · {tax.invoice_no}</span>}</dd></div>
                  <div className="flex justify-between"><dt className="text-gray-500">공급받는 자</dt><dd>{tax.company_name} ({tax.business_no})</dd></div>
                  <div className="flex justify-between"><dt className="text-gray-500">공급가액 / 부가세</dt><dd>{num(supplyAmount(tax.amount))}원 / {num(tax.amount - supplyAmount(tax.amount))}원</dd></div>
                  <div className="flex justify-between"><dt className="text-gray-500">받을 이메일</dt><dd>{tax.email}</dd></div>
                </dl>
              ) : !taxRequestable(o as never) ? (
                <p className="text-xs text-gray-500">결제가 끝난 주문만 요청할 수 있어요.</p>
              ) : (
                <form action={taxInvoiceAction.bind(null, o.order_no)} className="grid gap-2 text-xs md:grid-cols-2">
                  <input name="businessNo" required className="input h-9" placeholder="사업자등록번호 000-00-00000" defaultValue={bizInfo?.businessNo} aria-label="사업자등록번호" />
                  <input name="companyName" required maxLength={50} className="input h-9" placeholder="상호" defaultValue={bizInfo?.companyName} aria-label="상호" />
                  <input name="ceoName" required maxLength={30} className="input h-9" placeholder="대표자" defaultValue={bizInfo?.ceoName} aria-label="대표자" />
                  <input name="email" type="email" required maxLength={100} className="input h-9" placeholder="세금계산서 받을 이메일" defaultValue={bizInfo?.email} aria-label="이메일" />
                  <button className="btn-outline h-9 md:col-span-2">세금계산서 요청</button>
                </form>
              )}
            </div>
          )}

          {/* 상태 변경 이력 */}
          <details className="rounded-lg border border-gray-200 p-4">
            <summary className="cursor-pointer font-bold">처리 이력</summary>
            <ul className="mt-3 space-y-1 text-xs text-gray-600">
              {d.events.map((e) => (
                <li key={e.id}>
                  <span className="text-gray-400">{fmtDateTime(e.created_at)}</span> <b>{statusLabel(e.to_status)}</b>
                  {e.note && <span> · {e.note}</span>}
                </li>
              ))}
            </ul>
          </details>
        </section>
      </div>
    </main>
  );
}
