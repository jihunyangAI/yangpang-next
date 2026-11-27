"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useState } from "react";
import { useAction } from "./useAction";
import {
  addToCartAction, toggleWishAction, downloadableCoupons, downloadCouponAction, otherOffersAction, type CouponCardData,
} from "@/app/actions/shop";
import { num } from "@/lib/format";

/** 이미지 갤러리: 썸네일을 누르면 큰 사진을 바꾼다 */
export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [main, setMain] = useState(images[0]);
  return (
    <section data-gallery>
      <div className="-mx-4 aspect-square overflow-hidden bg-gray-100 md:mx-0 md:rounded-[32px]">
        <img src={main} alt={name} className="h-full w-full object-cover" data-gallery-main />
      </div>
      <div className="mt-3 flex gap-2">
        {images.map((img, i) => (
          <button key={i} type="button" onClick={() => setMain(img)}
            className={`h-16 w-16 overflow-hidden rounded-2xl border-2 md:h-20 md:w-20 ${img === main ? "border-brand-600" : "border-transparent"}`}>
            <img src={img} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </section>
  );
}

/** 장바구니 담기 결과 토스트 (장바구니 보기 버튼 포함) */
export function AddedToast() {
  return (
    <div className="pointer-events-auto flex items-center gap-4 rounded-full bg-gray-900/90 py-2 pl-5 pr-2 text-sm text-white shadow-lg">
      <span>장바구니에 담았어요</span>
      <Link href="/cart" className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-gray-900">장바구니 보기</Link>
    </div>
  );
}

export function useAddToCart() {
  const { exec, pending, toast, router } = useAction();
  return {
    pending,
    add: (vendorItemId: number, quantity: number) =>
      exec(() => addToCartAction(vendorItemId, quantity), () => {
        toast(<AddedToast />);
        router.refresh(); // 헤더 장바구니 수량
      }),
  };
}

/** 찜 하트 버튼 */
export function WishButton({ productId, initial }: { productId: number; initial: boolean }) {
  const [wished, setWished] = useState(initial);
  const { exec, back } = useAction();
  return (
    <button type="button" aria-pressed={wished} title={wished ? "찜 해제" : "찜하기"}
      onClick={() => exec(() => toggleWishAction(productId, back()), (d) => setWished(d.wished))}
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border bg-white text-xl ${wished ? "border-brand-300 text-brand-600" : "border-gray-200 text-gray-500 hover:text-brand-600"}`}>
      {wished ? "♥" : "♡"}
    </button>
  );
}

/** 수량 + 장바구니 담기 / 바로 구매 / 찜 (모바일 하단 고정 구매바 포함) */
export function BuyForm({ productId, vendorItemId, maxQuantity, stock, soldOut, wished, loggedIn, partnersButton }: {
  productId: number; vendorItemId: number; maxQuantity: number; stock: number; soldOut: boolean; wished: boolean; loggedIn: boolean; partnersButton?: React.ReactNode;
}) {
  const [qty, setQty] = useState(1);
  const { add, pending } = useAddToCart();
  const { toast } = useAction();
  const clamp = (n: number) => Math.min(Math.max(n || 1, 1), maxQuantity);
  return (
    <>
      <form id="buy-form" action="/checkout/direct" method="post" className="mt-5">
        <input type="hidden" name="vendorItemId" value={vendorItemId} />
        {soldOut ? (
          <div className="rounded-full bg-gray-100 py-3.5 text-center font-bold text-gray-600">일시품절된 옵션입니다</div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div className="flex h-12 items-center rounded-full border border-gray-200 bg-white" data-qty>
                <button type="button" className="h-full w-11 text-lg text-gray-700" aria-label="수량 줄이기" onClick={() => setQty(clamp(qty - 1))}>−</button>
                <input type="number" name="quantity" value={qty} min={1} max={maxQuantity} onChange={(e) => setQty(clamp(Number(e.target.value)))}
                  className="h-full w-10 bg-transparent text-center text-sm font-bold outline-none" aria-label="수량" />
                <button type="button" className="h-full w-11 text-lg text-gray-700" aria-label="수량 늘리기" onClick={() => setQty(clamp(qty + 1))}>+</button>
              </div>
              {stock <= 10 && <span className="text-xs text-gray-500">품절 임박 · {stock}개 남음</span>}
            </div>
            <div className="mt-4 hidden gap-2 md:flex">
              <button type="button" disabled={pending} onClick={() => add(vendorItemId, qty)} className="btn-secondary h-[52px] flex-1 text-base">장바구니 담기</button>
              <button type="submit" className="btn-primary h-[52px] flex-1 text-base">바로 구매</button>
              <WishButton productId={productId} initial={wished} />
            </div>
          </>
        )}
        <div className="mt-3 flex gap-2 text-sm text-gray-500">
          <button type="button" className="underline-offset-4 hover:text-gray-900 hover:underline"
            onClick={() => {
              navigator.clipboard?.writeText(location.href);
              toast("링크를 복사했어요");
            }}>
            링크 복사
          </button>
          {loggedIn && partnersButton}
        </div>
      </form>
      <div id="partners-link"></div>
      {/* 모바일 하단 고정 구매바 (기획서 P-11) */}
      {!soldOut && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-gray-200 bg-white px-4 pb-5 pt-3 md:hidden">
          <button type="button" disabled={pending} onClick={() => add(vendorItemId, qty)} className="btn-secondary h-12 flex-1 text-[15px]">장바구니</button>
          <button type="submit" form="buy-form" className="btn-primary h-12 flex-1 text-[15px]">바로 구매</button>
          <WishButton productId={productId} initial={wished} />
        </div>
      )}
    </>
  );
}

/** 쿠폰 카드 (쿠폰존·상품 상세 공용) */
export function CouponCard({ c }: { c: CouponCardData }) {
  const [owned, setOwned] = useState(c.owned);
  const [justGot, setJustGot] = useState(false);
  const { exec, back } = useAction();
  return (
    <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-white text-sm">
      <div className="flex w-28 shrink-0 flex-col items-center justify-center bg-brand-600 px-2 text-white">
        <p className="text-lg font-black">{c.benefit}</p>
        <p className="text-[11px] opacity-90">{c.kind === "CART" ? "장바구니 쿠폰" : "상품 쿠폰"}</p>
      </div>
      <div className="min-w-0 flex-1 p-3">
        <p className="font-bold">{c.name}</p>
        <p className="text-xs text-gray-500">
          {c.minOrderAmount > 0 && <span>{num(c.minOrderAmount)}원 이상 · </span>}
          <span>받은 날부터 {c.validDays}일</span>
          {c.remaining != null && <span> · 남은 수량 {c.remaining}</span>}
        </p>
        <div className="mt-2">
          {justGot ? (
            <span className="text-xs font-bold text-arrival">✓ 받았어요</span>
          ) : owned ? (
            <span className="text-xs font-bold text-gray-400">✓ 받은 쿠폰</span>
          ) : (
            <button type="button" className="rounded border border-brand-600 px-3 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50"
              onClick={() => exec(() => downloadCouponAction(c.id, back()), () => (setOwned(true), setJustGot(true)))}>
              쿠폰 받기 ↓
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 상품 상세 "이 상품 쿠폰 받기" (펼칠 때 한 번 불러옴) */
export function ProductCoupons({ productId }: { productId: number }) {
  const [coupons, setCoupons] = useState<CouponCardData[] | null>(null);
  return (
    <details className="mt-4 rounded-2xl border border-dashed border-brand-400 bg-white px-4 py-3 text-sm"
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open && coupons == null) downloadableCoupons(productId).then(setCoupons);
      }}>
      <summary className="cursor-pointer font-bold text-brand-700">이 상품 쿠폰 받기</summary>
      <div className="mt-2">
        {coupons == null ? (
          <p className="text-xs text-gray-400">불러오는 중...</p>
        ) : (
          <div className="space-y-2">
            {coupons.map((c) => <CouponCard key={c.id} c={c} />)}
            {coupons.length === 0 && <p className="text-xs text-gray-500">이 상품에 받을 수 있는 쿠폰이 없어요</p>}
          </div>
        )}
      </div>
    </details>
  );
}

type Offer = Awaited<ReturnType<typeof otherOffersAction>>[number];
const COND: Record<string, string> = { REFURB_BEST: "리퍼 최상", REFURB_GOOD: "리퍼 상", REFURB_FAIR: "리퍼 중" };

/** "다른 판매자 보기" */
export function OtherOffers({ itemId, count }: { itemId: number; count: number }) {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const { add } = useAddToCart();
  return (
    <>
      <button type="button" className="ml-1 font-bold text-sea-600 underline underline-offset-4" onClick={() => otherOffersAction(itemId).then(setOffers)}>
        다른 판매자 보기 ({count - 1})
      </button>
      {offers && (
        <div id="other-offers" className="mt-2 rounded-lg border border-gray-200 text-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
            <b>이 옵션을 파는 판매자 {offers.length}곳</b>
            <button type="button" className="text-xs text-gray-400" onClick={() => setOffers(null)}>닫기 ✕</button>
          </div>
          <ul className="divide-y divide-gray-100">
            {offers.map((o) => (
              <li key={o.vendorItemId} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p>
                    <b>{num(o.salePrice)}원</b>
                    {o.winner && <span className="badge ml-1 bg-brand-50 text-brand-700">대표 판매자</span>}
                    {o.condition !== "NEW" && <span className="badge ml-1 bg-gray-900 text-white">{COND[o.condition]}</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {o.sellerName} · {o.deliveryLabel}
                    {o.deliveryType === "SELLER" && ` · 배송비 ${num(o.shippingFee)}원`}
                  </p>
                </div>
                {o.stock > 0 ? (
                  <button type="button" className="btn-outline h-8 shrink-0 px-3 text-xs" onClick={() => add(o.vendorItemId, 1)}>담기</button>
                ) : (
                  <span className="shrink-0 text-xs text-gray-400">품절</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
