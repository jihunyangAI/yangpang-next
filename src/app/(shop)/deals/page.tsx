/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { activeDealCards, dealEndsInMillis } from "@/lib/display";
import { Countdown } from "@/components/client/Countdown";
import { CartAddButton } from "@/components/client/CartAddButton";
import { num } from "@/lib/format";

export const metadata = { title: "오늘의 특가 - YangPang" };

/** 오늘의 특가 목록 (기획서 5.6) */
export default async function DealsPage() {
  const [deals, endsIn] = await Promise.all([activeDealCards(), dealEndsInMillis()]);
  return (
    <main className="flex-1">
      <section className="bg-brand-600 py-8 text-white md:py-10">
        <div className="container-page flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">오늘의 특가</h1>
            <p className="mt-1 text-sm opacity-90">매일 오전 7시에 바뀌는 한정 수량 특가 · 1회 주문 수량 제한</p>
          </div>
          <p className="rounded-lg bg-white/15 px-4 py-2 text-sm font-bold tabular-nums ring-1 ring-white/25">
            다음 교체까지 <Countdown millis={endsIn} />
          </p>
        </div>
      </section>

      <section className="container-page py-6">
        {deals.length === 0 && <p className="py-20 text-center text-gray-400">오늘의 특가를 준비 중이에요. 오전 7시에 다시 와 주세요</p>}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-5">
          {deals.map((d) => (
            <li key={d.dealId} className={`relative ${d.soldOut ? "opacity-60" : ""}`}>
              <Link href={`/products/${d.productId}?item=${d.itemId}`} className="group block">
                <div className="relative overflow-hidden rounded-xl bg-gray-100 ring-1 ring-black/[0.04]">
                  <img src={d.imageUrl} alt={d.name} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" loading="lazy" />
                  {d.soldOut ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-lg font-black text-white">모두 팔렸어요</span>
                  ) : (
                    <>
                      <span className="off-badge absolute left-2.5 top-0">{d.discountRate}%</span>
                      <span className="absolute bottom-2.5 left-2.5 rounded-md bg-white/95 px-2 py-1 text-[11px] font-bold text-brand-700 shadow-sm">{d.remaining}개 남음</span>
                    </>
                  )}
                </div>
                <p className="mt-3 line-clamp-2 text-[13px] leading-[1.3] text-gray-800 md:text-sm">{d.name}</p>
                {d.optionText != null && <p className="text-xs text-gray-400">{d.optionText}</p>}
                <p className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="price text-[15px] text-sale md:text-base">{d.discountRate}%</span>
                  <span className="price text-[15px] md:text-[17px]">{num(d.dealPrice)}<span className="ml-px text-[13px] font-bold">원</span></span>
                </p>
                <del className="text-xs tabular-nums text-gray-400">{num(d.salePrice)}원</del>
              </Link>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-sale" style={{ width: `${d.soldPercent}%` }}></div>
              </div>
              <p className="mt-1 text-xs text-gray-500">{d.soldPercent}% 판매 · {d.deliveryLabel}</p>
              {!d.soldOut && (
                <div className="mt-2">
                  <CartAddButton vendorItemId={d.vendorItemId} className="btn-outline h-9 w-full border-brand-600 text-brand-600 hover:bg-brand-50" />
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-xs text-gray-400">
          · 특가 수량이 모두 팔리면 일반 판매가로 돌아갑니다. 장바구니에 담아 두어도 주문할 때 수량이 남아 있어야 특가가 적용돼요. · 양팡플러스 회원가가
          특가보다 낮으면 회원가가 적용되고, 둘을 겹쳐 할인하지 않아요.
        </p>
      </section>
    </main>
  );
}
