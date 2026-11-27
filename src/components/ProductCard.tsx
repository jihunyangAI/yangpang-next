import Link from "next/link";
import type { ProductCard as Card } from "@/lib/catalog";
import { num, ratingPercent } from "@/lib/format";

/** 상품 카드 공통 컴포넌트 (기획서 D-04). href·ad로 검색 광고 카드도 그린다 */
export function ProductCard({ card, adultVerified, href, ad = false }: { card: Card; adultVerified: boolean; href?: string; ad?: boolean }) {
  const hasDiscount = card.discountRate > 0;
  return (
    <Link
      href={href ?? `/products/${card.productId}`}
      rel={ad ? "sponsored" : undefined}
      prefetch={false}
      className={`group flex flex-col gap-1.5 ${card.soldOut ? "opacity-60" : ""}`}
    >
      <div className="relative mb-1 aspect-square overflow-hidden rounded-[22px] bg-gray-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.imageUrl} alt={card.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        {hasDiscount && !card.soldOut && <span className="off-badge absolute right-2.5 top-2.5">{card.discountRate}%</span>}
        {/* 19세 이상 상품: 성인 인증 전에는 이미지를 가린다 */}
        {card.adult && !adultVerified && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gray-800 text-white">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-rose-500 text-lg font-black">19</span>
            <span className="text-[11px] opacity-80">성인 인증 후 볼 수 있어요</span>
          </span>
        )}
        {card.soldOut && <span className="absolute inset-0 flex items-center justify-center bg-gray-900/45 text-sm font-bold text-white">일시품절</span>}
        {ad && <span className="absolute left-2.5 top-2.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-bold text-gray-600 ring-1 ring-gray-200">AD</span>}
      </div>

      <p className="line-clamp-2 text-sm leading-snug text-gray-800 group-hover:underline">{card.name}</p>

      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[17px] font-bold">
          <span>{num(card.salePrice)}</span>원
        </span>
        {hasDiscount && <del className="text-xs text-gray-500">{num(card.listPrice)}원</del>}
      </p>

      {card.plusPrice != null && card.plusPrice < card.salePrice && (
        <p className="-mt-0.5 text-xs font-bold text-plus">플러스 회원가 {num(card.plusPrice)}원</p>
      )}
      <p className={`text-xs font-bold ${card.deliveryType === "FRESH" ? "text-fresh" : card.deliveryType === "SELLER" ? "text-gray-500" : "text-arrival"}`}>
        <span>{card.deliveryLabel}</span> · <span>{card.arrivalText}</span>
      </p>

      {card.reviewCount > 0 && (
        <div className="flex items-center gap-1 text-xs text-gray-500">
          <span className="stars" aria-label={`별점 ${card.rating.toFixed(1)}`}>
            <span style={{ width: `${ratingPercent(card.rating)}%` }}></span>
          </span>
          <span>({num(card.reviewCount)})</span>
        </div>
      )}
    </Link>
  );
}
