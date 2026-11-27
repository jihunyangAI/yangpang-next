/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Countdown } from "@/components/client/Countdown";
import { SantaSleigh } from "./SantaSleigh";
import { Logo } from "@/components/Logo";
import type { ProductCard } from "@/lib/catalog";

/**
 * 홈 홀리데이 히어로 (design_yangpang.md 5.2, 2026-11-28 다홍 바탕으로 변경). 다홍 무늬 바탕 + 흰 글자 + 금색 + 흰 버튼,
 * 하늘에서 달려 내려오는 산타 썰매(SantaSleigh).
 * 오른쪽에는 화장품·선물 상품 7개를 선물 더미처럼 쌓고(일부는 금색 리본), 모바일은 가로 줄로 보여 준다. 눈 내림은 CSS(.yp-snow), reduced-motion이면 멈춤.
 */
export function HolidayHero({ gifts, days, millis, year }: { gifts: ProductCard[]; days: number; millis: number; year: number }) {
  return (
    <section className="yp-hero-red relative isolate overflow-hidden text-white" aria-labelledby="holiday-hero">
      {/* 극장 커튼: 양옆에서 천천히 닫혔다 열림 (내용보다 뒤) */}
      <div className="yp-curtain yp-curtain-l" aria-hidden="true" />
      <div className="yp-curtain yp-curtain-r" aria-hidden="true" />
      <div className="yp-valance" aria-hidden="true" />
      {/* 함박눈: 크기가 다른 세 겹 (글자보다 앞이지만 클릭은 통과) */}
      <div className="yp-snow-heavy" aria-hidden="true"><i /><i /><i /></div>
      <div className="yp-sleigh" aria-hidden="true">
        <div className="yp-sleigh-bob">
          <SantaSleigh />
        </div>
      </div>

      <div className="container-page relative z-10 grid items-center gap-10 pb-6 pt-24 md:pt-16 lg:grid-cols-[1fr_540px] lg:pb-24">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-holly md:text-[13px]">
            <span aria-hidden="true">✦</span> HOLIDAY EDITION {year}
          </p>
          <h1 id="holiday-hero" className="mt-4 text-[34px] font-extrabold leading-[1.15] tracking-tight md:text-[56px]">
            올해의 선물,
            <br />
            {/* "양팡" 대신 로고 (다홍 바탕용 흰·금색). 화면 낭독기에는 YangPang으로 읽힘 */}
            <span className="sr-only">YangPang</span>
            <Logo variant="yp-logo--onred" />
            <span className="ml-[0.12em]">에서 고르세요</span>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/85 md:text-base">
            받는 사람별 선물 가이드와 매일 바뀌는 연말 특가. 크리스마스 전 도착 보장 상품만 골라 담았어요.
          </p>

          <div className="mt-7 inline-flex items-stretch overflow-hidden rounded-xl ring-1 ring-holly/50">
            <div className="flex flex-col justify-center bg-holly px-4 py-2.5 text-brand-900">
              <span className="text-[11px] font-bold leading-none">크리스마스까지</span>
              <span className="mt-1 text-2xl font-extrabold leading-none tabular-nums">D-{days}</span>
            </div>
            <div className="flex flex-col justify-center bg-black/15 px-4 py-2.5">
              <span className="text-[11px] leading-none text-white/60">남은 시간</span>
              <span className="mt-1 text-lg font-bold leading-none tabular-nums text-white">
                <Countdown millis={millis} />
              </span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/holiday" className="btn h-12 bg-white px-7 text-[15px] text-brand-700 shadow-lg hover:bg-brand-50">선물 고르기</Link>
            <Link href="/deals" className="btn h-12 border border-white/60 px-7 text-[15px] text-white hover:bg-white/10">연말 특가 보기</Link>
          </div>
        </div>

        {/* 선물 더미: 화장품·선물 상품 7개를 상자처럼 겹쳐 쌓는다 (각각 상품 상세로 이동) */}
        <div className="relative mx-auto hidden h-[440px] w-[540px] lg:block">
          {gifts.slice(0, 7).map((g, i) => {
            const pos = [
              "left-[170px] top-[36px] h-56 w-56 rotate-2 z-30",
              "left-0 top-[64px] h-44 w-44 -rotate-6 z-20",
              "left-[380px] top-0 h-40 w-40 rotate-6 z-10",
              "left-[372px] top-[168px] h-44 w-44 -rotate-3 z-30",
              "left-[24px] top-[252px] h-40 w-40 rotate-3 z-30",
              "left-[196px] top-[272px] h-40 w-40 -rotate-2 z-40",
              "left-[70px] top-[-22px] h-28 w-28 -rotate-12 z-10",
            ][i];
            const ribbon = i === 0 || i === 3 || i === 5;
            return (
              <Link key={g.productId} href={`/products/${g.productId}`} title={g.name} prefetch={false}
                className={`group absolute overflow-hidden rounded-xl shadow-xl ring-2 ring-white/70 transition-transform duration-300 hover:z-50 hover:scale-105 ${pos}`}>
                <img src={g.imageUrl} alt={g.name} className="h-full w-full object-cover" />
                {ribbon && (
                  <>
                    <span className="yp-gift-ribbon inset-0" aria-hidden="true" />
                    <span className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-sm bg-holly shadow" aria-hidden="true" />
                  </>
                )}
                {/* 가격 꼬리표 */}
                <span className="absolute bottom-2 left-2 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-gray-900 shadow-sm">
                  {g.discountRate > 0 && <span className="mr-1 text-sale">{g.discountRate}%</span>}
                  {g.salePrice.toLocaleString("ko-KR")}원
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 모바일·태블릿: 선물 상품 가로 줄 (넘겨 보기) */}
      {gifts.length > 0 && (
        <div className="no-scrollbar relative z-10 mb-24 flex gap-3 overflow-x-auto px-4 pb-2 md:px-8 lg:hidden">
          {gifts.map((g) => (
            <Link key={g.productId} href={`/products/${g.productId}`} prefetch={false} className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl shadow-lg ring-2 ring-white/70">
              <img src={g.imageUrl} alt={g.name} className="h-full w-full object-cover" />
              <span className="absolute bottom-1.5 left-1.5 rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-gray-900">
                {g.salePrice.toLocaleString("ko-KR")}원
              </span>
            </Link>
          ))}
        </div>
      )}
      <div className="yp-gold-rule" aria-hidden="true" />
    </section>
  );
}
