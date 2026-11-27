/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Countdown } from "@/components/client/Countdown";
import { SantaSleigh } from "./SantaSleigh";

/**
 * 홈 홀리데이 히어로 (design_yangpang.md 5.2, 2026-11-28 다홍 바탕으로 변경). 다홍 무늬 바탕 + 흰 글자 + 금색 + 흰 버튼,
 * 하늘에서 달려 내려오는 산타 썰매(SantaSleigh).
 * 오른쪽 사진 3장은 금색 리본을 두른 선물 상자처럼 겹쳐 놓는다. 눈 내림은 CSS(.yp-snow), reduced-motion이면 멈춤.
 */
export function HolidayHero({ pics, days, millis }: { pics: string[]; days: number; millis: number }) {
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

      <div className="container-page relative z-10 grid items-center gap-10 pb-24 pt-24 md:grid-cols-[1.1fr_1fr] md:py-16 md:pb-24 md:pt-16">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-holly md:text-[13px]">
            <span aria-hidden="true">✦</span> HOLIDAY EDITION 2026
          </p>
          <h1 id="holiday-hero" className="mt-4 text-[34px] font-extrabold leading-[1.15] tracking-tight md:text-[56px]">
            올해의 선물,
            <br />
            양팡에서 고르세요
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

        {/* 선물 상자 사진 3장 */}
        <div className="relative mx-auto hidden h-[360px] w-[440px] md:block" aria-hidden="true">
          {pics.slice(0, 3).map((u, i) => {
            const pos = ["left-0 top-12 h-48 w-48 -rotate-6", "left-[150px] top-0 z-10 h-60 w-60 rotate-3", "left-[70px] top-[190px] z-20 h-40 w-40 -rotate-2"][i];
            return (
              <div key={i} className={`absolute overflow-hidden rounded-xl shadow-xl ring-1 ring-white/20 ${pos}`}>
                <img src={u} alt="" className="h-full w-full object-cover" />
                <span className="yp-gift-ribbon inset-0" />
                <span className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-sm bg-holly shadow" />
              </div>
            );
          })}
        </div>
      </div>
      <div className="yp-gold-rule" aria-hidden="true" />
    </section>
  );
}
