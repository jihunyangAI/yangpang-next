/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Fan } from "./Visual";
import { num } from "@/lib/format";
import type { Banner } from "@/lib/display";

/**
 * 홈 무료배송(양팡플러스) 배너 슬라이드. 다른 배너와 같은 틀(단색 바탕·왼쪽 아래 글자·오른쪽 사진 카드)에
 * "배송비 3,000원 → 0원" 한 줄과, 사진 아래 길을 천천히 지나가는 작은 트럭 하나만 더했다. 움직임은 globals.css의 .yp-free
 */
export function PlusPromo({ b, pics, fee }: { b: Banner; pics: string[]; fee: number }) {
  return (
    <Link href={b.linkUrl} className="yp-free relative flex h-52 w-full shrink-0 snap-start items-end overflow-hidden bg-plus p-6 text-white md:h-[360px] md:p-11">
      {/* PC: 펼친 사진 카드 + 그 아래 길 위의 트럭 */}
      <div className="absolute right-10 top-[44%] hidden -translate-y-1/2 lg:block">
        <Fan urls={pics} size="md" />
      </div>
      <div className="yp-lane pointer-events-none absolute bottom-[46px] right-10 hidden w-[250px] lg:block" aria-hidden="true">
        <svg className="yp-truck" width="58" height="32" viewBox="0 0 200 112" fill="none">
          <rect x="8" y="10" width="118" height="68" rx="12" fill="#ffffff" />
          <rect x="8" y="54" width="118" height="8" fill="#d6283b" />
          <path d="M126 30h34c6 0 11 3 14 8l14 20c2 3 3 6 3 9v11H126z" fill="#dbe5f3" />
          <path d="M136 38h22c3 0 6 2 7 4l9 13h-38z" fill="#3a5d96" />
          <circle cx="46" cy="86" r="15" fill="#0d1b33" stroke="#ffffff" strokeWidth="5" />
          <circle cx="158" cy="86" r="15" fill="#0d1b33" stroke="#ffffff" strokeWidth="5" />
        </svg>
      </div>
      {/* 모바일: 사진 한 장 (다른 슬라이드와 같은 자리) */}
      {pics.length > 0 && (
        <img src={pics[0]} alt="" aria-hidden="true" loading="lazy"
          className="absolute -right-4 -top-3 h-32 w-32 rotate-6 rounded-xl object-cover opacity-95 shadow-lg ring-4 ring-white/70 lg:hidden" />
      )}
      <div className="relative max-w-[62%] lg:max-w-[48%]">
        <p className="text-xs font-medium tracking-[0.15em] opacity-90 md:text-sm">{b.caption ?? "양팡플러스"}</p>
        <p className="mt-2 break-keep text-[26px] font-extrabold leading-tight tracking-tight md:text-[42px]">{b.title}</p>
        <p className="yp-fee mt-3 text-sm md:mt-4 md:text-base">
          <span className="opacity-75">배송비</span> <span className="yp-fee-old">{num(fee)}원</span> <span className="yp-fee-new">0원</span>
        </p>
        {b.subtitle && <p className="mt-2 hidden text-sm opacity-80 sm:block md:text-base">{b.subtitle}</p>}
      </div>
    </Link>
  );
}
