/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { layoutData } from "@/lib/layout-data";
import { checkoutView, ENTRANCE_LABEL, loadDraft, REQUEST_NOTES, selectionFromSearch } from "@/lib/checkout";
import { PAYMENT_METHODS } from "@/lib/order-status";
import { num } from "@/lib/format";
import { CheckoutForm } from "@/components/client/CheckoutForm";
import { placeOrderAction } from "@/app/actions/checkout";
import { currentSeason } from "@/lib/season";

export const metadata = { title: "주문/결제 - YangPang" };

/** 주문서 (기획서 O-01, O-02). 처음 열 때는 가장 유리한 쿠폰을 자동으로 고른다 */
export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const me = await requireMe();
  const draft = await loadDraft();
  if (!draft) redirect("/cart");
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const gift = one("gift") === "true";
  const addressId = one("addressId") ? Number(one("addressId")) : null;
  const co = await checkoutView(me.id, me.isPlus, draft, addressId, selectionFromSearch(sp));
  const { policy } = await layoutData();
  const holiday = (await currentSeason()) === "holiday";
  const disabled = co.selectedAddress == null && !gift;

  return (
    <main className="flex-1 pb-36 md:pb-0">
      <div className="container-page py-4 md:py-8">
        <h1 className="mb-4 text-xl font-extrabold tracking-tight md:text-2xl">주문/결제</h1>
        <CheckoutForm key={JSON.stringify(sp)} action={placeOrderAction} className="md:flex md:items-start md:gap-6">
          {co.selectedAddress && <input type="hidden" name="addressId" value={co.selectedAddress.id} />}
          <input type="hidden" name="manual" value="true" />
          {co.warnings.length > 0 && (
            <div className="mb-3 w-full rounded-md bg-yellow-50 p-3 text-sm text-yellow-800 md:hidden">
              {co.warnings.map((w, i) => <p key={i}>{w}</p>)}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-4 text-sm">
            {/* 구매자 */}
            <section className="card p-5">
              <h2 className="mb-3 text-base font-extrabold tracking-tight">구매자 정보</h2>
              <dl className="grid grid-cols-[80px_1fr] gap-y-1.5">
                <dt className="text-gray-500">이름</dt><dd>{co.buyerName}</dd>
                <dt className="text-gray-500">이메일</dt><dd>{co.buyerEmail}</dd>
                <dt className="text-gray-500">휴대폰</dt><dd>{co.buyerPhone}</dd>
              </dl>
            </section>

            {/* 받는 사람 / 배송지 */}
            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-extrabold tracking-tight">받는 사람 정보</h2>
                {!gift && <Link href="/my/addresses/new?continue=/checkout" className="text-xs text-brand-700 underline">+ 새 배송지</Link>}
              </div>
              {/* 내가 받기 / 선물하기 (홀리데이 시즌에는 선물하기를 눈에 띄게) */}
              {holiday && !gift && (
                <Link href="/checkout?gift=true" className="mb-3 flex items-center gap-3 rounded-lg bg-evergreen-100 px-4 py-3 text-sm text-evergreen-900 ring-1 ring-evergreen-700/15 hover:ring-evergreen-700/30">
                  <span className="text-lg" aria-hidden="true">🎁</span>
                  <span className="flex-1"><b>크리스마스 선물인가요?</b> 받는 분 주소를 몰라도 선물하기로 보낼 수 있어요</span>
                  <span className="text-xs font-bold text-evergreen-700">선물하기 ›</span>
                </Link>
              )}
              <div className={`mb-4 grid grid-cols-2 gap-1 rounded-lg p-1 text-center ${holiday ? "bg-evergreen-100" : "bg-gray-100"}`}>
                <Link href="/checkout" className={`rounded-md py-2 ${!gift ? "bg-white font-bold shadow-sm" : "text-gray-500"}`}>내가 받기</Link>
                <Link href="/checkout?gift=true" className={`rounded-md py-2 ${gift ? "bg-white font-bold shadow-sm" : "text-gray-500"}`}>🎁 선물하기</Link>
              </div>

              {gift ? (
                <div className="space-y-3">
                  <input type="hidden" name="gift" value="true" />
                  <p className={`rounded-lg p-3 text-xs ${holiday ? "bg-evergreen-100 text-evergreen-900" : "bg-brand-50 text-brand-800"}`}>
                    받는 분의 이름과 휴대폰 번호만 입력하세요. 결제가 끝나면 받는 분께 선물 링크가 가고(모의 문자, 실제로 보내지 않아요), 받는 분이 링크에서 배송지를 입력하면 출고돼요. 5일 안에 입력하지 않으면 자동으로 취소·환불돼요.
                  </p>
                  <label className="block">
                    <span className="mb-1 block font-semibold">받는 분 이름</span>
                    <input name="giftName" required maxLength={50} defaultValue={one("giftName") ?? ""} className="input" placeholder="홍길동" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold">받는 분 휴대폰</span>
                    <input name="giftPhone" required inputMode="tel" maxLength={13} defaultValue={one("giftPhone") ?? ""} className="input" placeholder="010-1234-5678" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold">선물 메시지 <span className="font-normal text-gray-400">(선택, 200자)</span></span>
                    <textarea name="giftMessage" rows={2} maxLength={200} className="input" defaultValue={one("giftMessage") ?? ""} placeholder="생일 축하해!"></textarea>
                  </label>
                </div>
              ) : co.selectedAddress == null ? (
                <div className="rounded-md bg-gray-50 p-4 text-center">
                  <p className="text-gray-600">등록된 배송지가 없어요.</p>
                  <Link href="/my/addresses/new?continue=/checkout" className="btn-primary mt-3">배송지 추가하기</Link>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {co.addresses.map((a) => {
                      const on = a.id === co.selectedAddress!.id;
                      return (
                        <Link key={a.id} href={`/checkout?addressId=${a.id}`} scroll={false}
                          className={`flex gap-3 rounded-md border p-3 ${on ? "border-brand-600 bg-brand-50" : "border-gray-200 hover:border-gray-400"}`}>
                          <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? "border-brand-600" : "border-gray-300"}`}>
                            {on && <span className="h-2 w-2 rounded-full bg-brand-600"></span>}
                          </span>
                          <span className="min-w-0">
                            <b>{a.recipient}</b>
                            {a.label && <span className="ml-1 rounded bg-gray-100 px-1.5 text-xs text-gray-600">{a.label}</span>}
                            {a.isDefault && <span className="ml-1 rounded bg-brand-100 px-1.5 text-xs text-brand-700">기본</span>}
                            <span className="block text-gray-600">{a.address1} {a.address2 ?? ""}</span>
                            <span className="block text-xs text-gray-500">{a.phone} · {ENTRANCE_LABEL[a.entranceType]}</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                  <label className="mt-4 block">
                    <span className="mb-1 block font-semibold">배송 요청사항</span>
                    <select name="requestNote" className="input" defaultValue={one("requestNote") ?? co.selectedAddress.requestNote ?? REQUEST_NOTES[0]}>
                      {REQUEST_NOTES.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                </>
              )}
            </section>

            {/* 방문 설치일 (양팡설치) */}
            {co.installDates.length > 0 && (
              <section className="card p-5">
                <h2 className="mb-1 text-base font-extrabold tracking-tight">🔧 방문 설치일</h2>
                <p className="mb-3 text-xs text-gray-500">양팡설치 상품은 고른 날 기사님이 방문해 조립·설치해요 (설치비 무료, 일요일 제외, 모의).</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {co.installDates.map((d, i) => (
                    <label key={d.date} className="cursor-pointer rounded-md border border-gray-200 p-2 text-center has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                      <input type="radio" name="installDate" value={d.date} required className="sr-only" defaultChecked={one("installDate") ? one("installDate") === d.date : i === 0} />
                      <span className="text-sm font-semibold">{d.label}</span>
                    </label>
                  ))}
                </div>
              </section>
            )}

            {/* 개인통관고유부호 (양팡직구) */}
            {co.needsCustomsCode && (
              <section className="card p-5">
                <h2 className="mb-1 text-base font-extrabold tracking-tight">🌏 개인통관고유부호</h2>
                <p className="mb-3 text-xs text-gray-500">양팡직구(해외 배송) 상품이 있어 필요해요. P로 시작하는 13자리, 연구용이라 형식만 확인하는 가짜 번호예요. 다음 주문에 자동으로 채워요.</p>
                <input name="customsCode" required maxLength={15} className="input font-mono" placeholder="P123456789012"
                  defaultValue={one("customsCode") ?? co.savedCustomsCode ?? ""} pattern="[Pp][0-9]{12}" aria-label="개인통관고유부호" />
                <p className="mt-2 text-xs text-gray-500">단순 변심으로 반품하면 해외 반송비 {num(policy.GLOBAL_RETURN_FEE)}원을 내야 해요.</p>
              </section>
            )}

            {/* 배송 상품 */}
            <section className="card p-5">
              <h2 className="mb-3 text-base font-extrabold tracking-tight">배송 상품 <span className="text-gray-400">{co.itemCount}</span></h2>
              {co.groups.map((g, gi) => (
                <div key={gi} className="mb-4 last:mb-0">
                  <div className="mb-2 flex items-center justify-between rounded bg-gray-50 px-3 py-2">
                    <span><b>{g.label}</b> · <span className="font-semibold text-arrival">{g.arrivalText}</span></span>
                    <span className="text-xs text-gray-500">{g.fee === 0 ? "무료배송" : "배송비 " + num(g.fee) + "원"}</span>
                  </div>
                  <ul>
                    {g.lines.map((l) => (
                      <li key={l.index} className="contents">
                        <div className="flex gap-3 py-2">
                          <img src={l.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-1">{l.productName}</p>
                            <p className="text-xs text-gray-500">
                              {l.optionText && <span>{l.optionText} · </span>}
                              <span>{l.quantity}개</span>
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <b className="price">{num(l.lineAmount)}원</b>
                            {l.couponDiscount > 0 && <p className="text-xs text-sale">-{num(l.couponDiscount)}원</p>}
                          </div>
                        </div>
                        {l.couponOptions.length > 0 && (
                          <div className="-mt-1 pb-2 pl-[68px]">
                            <select name={`pc_${l.index}`} defaultValue={l.chosenCoupon ?? 0} aria-label={`${l.productName} 상품 쿠폰`}
                              className="recalc w-full rounded border border-gray-300 px-2 py-1.5 text-xs">
                              <option value="0">상품 쿠폰 사용 안 함</option>
                              {l.couponOptions.map((c) => (
                                <option key={c.memberCouponId} value={c.memberCouponId}>
                                  🎟️ {c.name} ({c.benefit}) -{num(c.discount)}원
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            {/* 할인 · 양팡캐시 */}
            <section className="card p-5">
              <h2 className="mb-3 text-base font-extrabold tracking-tight">할인 · 양팡캐시</h2>
              <label className="block">
                <span className="mb-1 block font-semibold">장바구니 쿠폰</span>
                <select name="cartCoupon" className="recalc input" defaultValue={co.chosenCartCoupon ?? ""}>
                  <option value="">사용 안 함</option>
                  {co.cartCouponOptions.map((c) => (
                    <option key={c.memberCouponId} value={c.memberCouponId}>
                      {c.name} ({c.benefit}){c.discount > 0 ? ` 최대 -${num(c.discount)}원` : " · 조건 미달"}
                    </option>
                  ))}
                </select>
                {co.cartCouponOptions.length === 0 && (
                  <span className="mt-1 block text-xs text-gray-400">쓸 수 있는 장바구니 쿠폰이 없어요. <Link href="/coupons" className="underline">쿠폰존</Link>에서 받아 보세요</span>
                )}
              </label>
              <div className="mt-4">
                <span className="mb-1 block font-semibold">양팡캐시 <span className="font-normal text-gray-500">(보유 {num(co.cashBalance)}원)</span></span>
                <div className="flex gap-2">
                  <input type="number" name="cash" min={0} max={co.maxCash} step={1} defaultValue={co.cashUsed} id="cash-input" className="recalc input" />
                  <button type="button" className="btn-outline shrink-0" data-fill-target="#cash-input" data-fill-value={co.maxCash} disabled={co.cashBalance === 0}>모두 사용</button>
                </div>
              </div>
              {co.warnings.length > 0 && (
                <div className="mt-3 hidden rounded-md bg-yellow-50 p-3 text-xs text-yellow-800 md:block">
                  {co.warnings.map((w, i) => <p key={i}>{w}</p>)}
                </div>
              )}
            </section>

            {/* 결제 수단 (모두 모의) */}
            <section className="card p-5">
              <h2 className="mb-1 text-base font-extrabold tracking-tight">결제 수단</h2>
              <p className="mb-3 text-xs text-gray-500">연구용 모의 결제입니다. 실제로 돈이 나가지 않으며 카드 정보도 받지 않습니다.</p>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map(([k, label], i) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 rounded-md border border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                    <input type="radio" name="method" value={k} defaultChecked={one("method") ? one("method") === k : i === 0} className="accent-brand-600" />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* 결제 금액 */}
          <aside className="mt-4 md:sticky md:top-40 md:mt-0 md:w-80">
            <div className="card p-5 text-sm">
              <p className="mb-3 font-bold">결제 금액</p>
              <dl className="space-y-2">
                <div className="flex justify-between"><dt className="text-gray-500">상품금액</dt><dd>{num(co.listAmount)}원</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">상품할인</dt><dd className="text-sale">-{num(co.listAmount - co.productAmount)}원</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">쿠폰 할인</dt><dd className="text-sale">-{num(co.couponDiscount)}원</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">양팡캐시</dt><dd className="text-sale">-{num(co.cashUsed)}원</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">배송비</dt><dd>{co.shippingFee === 0 ? "무료" : "+" + num(co.shippingFee) + "원"}</dd></div>
              </dl>
              <div className="mt-4 flex items-baseline justify-between border-t border-gray-200 pt-4">
                <span className="font-bold">최종 결제금액</span>
                <span className="price text-xl text-brand-600">{num(co.payAmount)}원</span>
              </div>
              {/* 고객이 본 금액. 주문 순간 금액이 달라졌으면(특가 소진·가격 변경) 주문을 막고 다시 확인하게 한다 */}
              <input type="hidden" name="expectedAmount" value={co.payAmount} />
              <label className="mt-4 flex items-start gap-2 text-xs text-gray-600">
                <input type="checkbox" name="agree" value="true" required className="mt-0.5 h-4 w-4 accent-brand-600" />
                <span>주문 상품 정보와 결제 금액을 확인했으며, 판매자에게 배송 정보가 제공되는 것에 동의합니다. (필수)</span>
              </label>
              <button type="submit" className="btn-primary mt-4 hidden h-12 w-full text-base md:flex" disabled={disabled}>{num(co.payAmount)}원 결제하기</button>
            </div>
          </aside>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white px-4 pb-5 pt-3 md:hidden">
            <button type="submit" className="btn-primary h-12 w-full text-base" disabled={disabled}>{num(co.payAmount)}원 결제하기</button>
          </div>
        </CheckoutForm>
      </div>
    </main>
  );
}
