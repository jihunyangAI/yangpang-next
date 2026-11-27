/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { cartView } from "@/lib/cart";
import { num } from "@/lib/format";
import { DeleteSelected, DeleteUnavailable, LineCheck, LineDelete, LineQty, SelectAll } from "@/components/client/CartControls";
import { startCheckoutFromCart } from "@/app/actions/checkout";

export const metadata = { title: "장바구니 - YangPang" };

/** 장바구니 (기획서 C-01~C-05). 회원은 DB, 비회원은 쿠키. 배송비는 선택한 상품만으로 계산한다 */
export default async function CartPage() {
  const cart = await cartView();
  const empty = cart.groups.length === 0 && cart.unavailable.length === 0;
  return (
    <main className="flex-1 pb-36 md:pb-0">
      <div className="container-page py-4 md:py-8">
        <h1 className="mb-5 text-2xl font-extrabold tracking-tight md:mb-6 md:text-[32px]">장바구니</h1>
        <div id="cart" className="md:flex md:items-start md:gap-8">
          {empty ? (
            <div className="card w-full px-4 py-20 text-center">
              <svg className="mx-auto h-11 w-11 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 4h2l2.4 11h11l2-8H6.2" />
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="18" cy="20" r="1.5" />
              </svg>
              <p className="mt-3 text-lg font-bold">장바구니에 담긴 상품이 없어요</p>
              <Link href="/" className="btn-primary mt-5">쇼핑 계속하기</Link>
            </div>
          ) : (
            <>
              <section className="min-w-0 flex-1 space-y-5">
                {/* 전체 선택 / 선택 삭제 */}
                <div className="flex items-center justify-between px-1 text-sm">
                  <SelectAll checked={cart.allSelected} count={cart.selectedCount} />
                  <DeleteSelected />
                </div>

                {/* 배송 묶음 */}
                {cart.groups.map((g) => (
                  <div key={g.key} className="card overflow-hidden px-5 md:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 py-4">
                      <p className="text-base font-bold text-sea-600">{g.label}</p>
                      <p className="text-xs">
                        {g.amount === 0 ? (
                          <span className="text-gray-400">선택한 상품 없음</span>
                        ) : g.fee === 0 ? (
                          <span className="font-semibold text-arrival">무료배송</span>
                        ) : g.remainingForFree > 0 ? (
                          <span className="text-gray-700">
                            <b className="text-brand-600">{num(g.remainingForFree)}원</b> 더 담으면 무료배송 · 배송비 <span>{num(g.fee)}원</span>
                          </span>
                        ) : (
                          <span className="text-gray-700">배송비 {num(g.fee)}원</span>
                        )}
                      </p>
                    </div>
                    <ul className="divide-y divide-gray-100">
                      {g.lines.map((l) => (
                        <li key={l.id} className="flex gap-3 py-5 md:gap-4">
                          <LineCheck id={l.id} checked={l.selected} />
                          <Link href={`/products/${l.productId}?item=${l.itemId}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gray-100 md:h-[88px] md:w-[88px]">
                            <img src={l.imageUrl} alt="" className="h-full w-full object-cover" />
                          </Link>
                          <div className="min-w-0 flex-1">
                            <Link href={`/products/${l.productId}?item=${l.itemId}`} className="line-clamp-2 text-sm hover:underline md:text-[15px]">{l.productName}</Link>
                            {l.optionText && <p className="mt-0.5 text-xs text-gray-500">{l.optionText}</p>}
                            <p className="mt-1 text-xs font-semibold text-arrival">{g.arrivalText}</p>
                            {l.stock <= 10 && <p className="text-xs text-brand-600">재고 {l.stock}개 남음</p>}
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <LineQty id={l.id} quantity={l.quantity} max={l.maxQuantity} />
                              <div className="text-right">
                                {l.listPrice > l.salePrice && <del className="block text-xs text-gray-400">{num(l.listPrice * l.quantity)}원</del>}
                                <b className="price text-base">{num(l.lineAmount)}원</b>
                              </div>
                            </div>
                          </div>
                          <LineDelete id={l.id} />
                        </li>
                      ))}
                    </ul>
                    {/* 무료배송까지 진행 막대 */}
                    {g.amount > 0 && g.remainingForFree > 0 && (
                      <div className="border-t border-gray-100 pb-5 pt-4" aria-hidden="true">
                        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                          <div className="h-full rounded-full bg-sea-600" style={{ width: `${Math.floor((g.amount * 100) / (g.amount + g.remainingForFree))}%` }}></div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {/* 품절·판매중지 */}
                {cart.unavailable.length > 0 && (
                  <div className="card px-5 md:px-6">
                    <div className="flex items-center justify-between border-b border-gray-100 py-4">
                      <p className="font-bold text-gray-500">구매할 수 없는 상품 <span>{cart.unavailable.length}</span></p>
                      <DeleteUnavailable />
                    </div>
                    <ul className="divide-y divide-gray-100">
                      {cart.unavailable.map((l) => (
                        <li key={l.id} className="flex gap-3 py-3 opacity-60">
                          <img src={l.imageUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
                          <div className="min-w-0 flex-1 text-sm">
                            <p className="line-clamp-1">{l.productName}</p>
                            <p className="text-xs font-semibold text-gray-500">일시품절</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* 결제 예정 금액 */}
              <aside className="mt-5 md:sticky md:top-44 md:mt-0 md:w-[360px]">
                <div className="rounded-xl bg-white p-6 text-[15px] md:p-7">
                  <h2 className="mb-4 text-xl font-extrabold tracking-tight">결제 예정 금액</h2>
                  <dl className="space-y-3">
                    <div className="flex justify-between"><dt className="text-gray-500">상품금액</dt><dd>{num(cart.listAmount)}원</dd></div>
                    <div className="flex justify-between"><dt className="text-gray-500">상품할인</dt><dd className="text-brand-600">-{num(cart.listAmount - cart.productAmount)}원</dd></div>
                    <div className="flex justify-between"><dt className="text-gray-500">배송비</dt><dd>{cart.shippingFee === 0 ? "무료" : "+" + num(cart.shippingFee) + "원"}</dd></div>
                  </dl>
                  <div className="mt-4 flex items-baseline justify-between border-t border-gray-200 pt-4">
                    <span className="font-bold">총 결제 예정</span>
                    <span className="price text-[26px] text-brand-600">{num(cart.totalAmount)}원</span>
                  </div>
                  {!cart.guest ? (
                    <form action={startCheckoutFromCart} className="mt-4 hidden md:block">
                      <button type="submit" className="btn-primary h-14 w-full text-[17px] disabled:opacity-50" disabled={cart.selectedCount === 0}>
                        {cart.selectedCount}개 주문하기
                      </button>
                    </form>
                  ) : (
                    <div className="mt-4 hidden md:block">
                      <Link href="/login?continue=/cart" className="btn-primary h-14 w-full text-[17px]">로그인하고 주문하기</Link>
                      <p className="mt-2 text-center text-xs text-gray-500">로그인하면 담은 상품이 내 장바구니로 합쳐져요</p>
                    </div>
                  )}
                </div>
              </aside>

              <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white px-4 pb-5 pt-3 md:hidden">
                {!cart.guest ? (
                  <form action={startCheckoutFromCart}>
                    <button type="submit" className="btn-primary h-12 w-full text-base disabled:opacity-50" disabled={cart.selectedCount === 0}>
                      {num(cart.totalAmount)}원 · {cart.selectedCount}개 주문하기
                    </button>
                  </form>
                ) : (
                  <Link href="/login?continue=/cart" className="btn-primary h-12 w-full text-base">로그인하고 구매하기</Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
