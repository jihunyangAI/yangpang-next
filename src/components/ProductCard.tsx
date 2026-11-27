import Link from "next/link";
import type { ProductCard as Card } from "@/lib/catalog";
import { num, ratingPercent } from "@/lib/format";

/**
 * 상품 카드 공통 컴포넌트 (기획서 D-04, design_yangpang.md 4.4).
 * 순서 고정: 사진 → 상품명 2줄 → 할인율·판매가 한 줄(+정가) → 회원가 → 배송·도착 → 별점.
 * href·ad로 검색 광고 카드도 그린다.
 */
export function ProductCard({ card, adultVerified, href, ad = false }: { card: Card; adultVerified: boolean; href?: string; ad?: boolean }) {
  const hasDiscount = card.discountRate > 0;
  return (
    <Link
      href={href ?? `/products/${card.productId}`}
      rel={ad ? "sponsored" : undefined}
      prefetch={false}
      className={`group flex flex-col ${card.soldOut ? "opacity-60" : ""}`}
    >
      <div className="relative mb-3 aspect-square overflow-hidden rounded-xl bg-gray-100 ring-1 ring-black/[0.04]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.imageUrl} alt={card.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]" />
        {hasDiscount && !card.soldOut && <span className="off-badge absolute left-2.5 top-0">{card.discountRate}%</span>}
        {/* 19세 이상 상품: 성인 인증 전에는 이미지를 가린다 */}
        {card.adult && !adultVerified && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gray-800 text-white">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-rose-500 text-lg font-black">19</span>
            <span className="text-[11px] opacity-80">성인 인증 후 볼 수 있어요</span>
          </span>
        )}
        {card.soldOut && <span className="absolute inset-0 flex items-center justify-center bg-gray-900/45 text-sm font-bold text-white">일시품절</span>}
        {ad && <span className="absolute right-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-gray-500 ring-1 ring-gray-200">AD</span>}
      </div>

      <p className="line-clamp-2 min-h-[2.6em] text-[13px] leading-[1.3] text-gray-800 group-hover:text-gray-900 md:text-sm">{card.name}</p>

      <p className="mt-1.5 flex items-baseline gap-1.5">
        {hasDiscount && <span className="price text-[15px] text-sale md:text-base">{card.discountRate}%</span>}
        <span className="price text-[15px] md:text-[17px]">
          {num(card.salePrice)}
          <span className="ml-px text-[13px] font-bold">원</span>
        </span>
      </p>
      {hasDiscount && <del className="text-xs tabular-nums text-gray-400">{num(card.listPrice)}원</del>}

      {card.plusPrice != null && card.plusPrice < card.salePrice && (
        <p className="mt-1 text-xs font-bold text-plus">
          <span className="mr-1 rounded-sm border border-gold px-1 text-[10px] text-gold">PLUS</span>
          회원가 {num(card.plusPrice)}원
        </p>
      )}
      <p className={`mt-1 text-xs font-semibold ${card.deliveryType === "FRESH" ? "text-fresh" : card.deliveryType === "SELLER" ? "text-gray-500" : "text-arrival"}`}>
        <span>{card.deliveryLabel}</span> · <span>{card.arrivalText}</span>
      </p>

      {card.reviewCount > 0 && (
        <div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
          <span className="stars" aria-label={`별점 ${card.rating.toFixed(1)}`}>
            <span style={{ width: `${ratingPercent(card.rating)}%` }}></span>
          </span>
          <span className="tabular-nums">({num(card.reviewCount)})</span>
        </div>
      )}
    </Link>
  );
}
