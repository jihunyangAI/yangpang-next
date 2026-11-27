import { layoutData } from "@/lib/layout-data";
import { giftGuide, GIFT_TABS } from "@/lib/holiday";
import { daysUntilChristmas } from "@/lib/season";
import { GiftGuide } from "@/components/holiday/GiftGuide";

export const metadata = { title: "홀리데이 선물 가이드 - YangPang" };

/** 홀리데이 선물 가이드 전체 화면 (design_yangpang.md 5.2, 머리말 메뉴 "홀리데이 기프트") */
export default async function HolidayPage({ searchParams }: PageProps<"/holiday">) {
  const sp = await searchParams;
  const { me } = await layoutData();
  const [guide, x] = await Promise.all([giftGuide(24), daysUntilChristmas()]);
  const initial = Math.max(0, GIFT_TABS.findIndex((t) => t.key === sp.tab));
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-evergreen-900 text-white">
        <div className="yp-snow" aria-hidden="true" />
        <div className="container-page relative py-10 md:py-14">
          <p className="text-xs font-bold tracking-[0.2em] text-holly">✦ HOLIDAY GIFT GUIDE</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight md:text-[44px]">누구에게 선물하세요?</h1>
          <p className="mt-3 text-sm text-white/75 md:text-base">
            받는 사람에 맞춰 많이 팔린 상품을 골랐어요 · 크리스마스까지 <b className="text-holly">D-{x.days}</b>
          </p>
        </div>
        <div className="yp-gold-rule" aria-hidden="true" />
      </section>
      <div className="container-page py-8 md:py-12">
        <GiftGuide guide={guide} adult={me?.adultVerified ?? false} cols={6} more={false} initial={initial} />
      </div>
    </main>
  );
}
