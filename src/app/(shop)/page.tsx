/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { Carousel } from "@/components/client/Carousel";
import { Countdown } from "@/components/client/Countdown";
import { Fan, Strip } from "@/components/Visual";
import { PlusPromo } from "@/components/PlusPromo";
import { layoutData } from "@/lib/layout-data";
import { activeDealCards, dealEndsInMillis, homeSections, liveExhibitions, showingBanners, themeGradient } from "@/lib/display";
import { bestSellers, cardsByIds, searchProducts } from "@/lib/catalog";
import { categoryVisual, exhibitionPhotos, forLink } from "@/lib/visuals";
import { forYou } from "@/lib/reco";
import { sql } from "@/lib/db";
import { currentSeason, daysUntilChristmas } from "@/lib/season";
import { giftGuide } from "@/lib/holiday";
import { HolidayHero } from "@/components/holiday/HolidayHero";
import { GiftGuide } from "@/components/holiday/GiftGuide";
import { num } from "@/lib/format";

const GIFT_SHORTCUT: [string, string, string] = ["선물 가이드", "/holiday", "M4 11h16v9H4z M3 7h18v4H3z M12 7v13 M12 7c-2-4-6-3-5 0 M12 7c2-4 6-3 5 0"];
const SHORTCUTS: [string, string, string][] = [
  ["양팡배송", "/search?delivery=YANGPANG", "M3 7h11v9H3z M14 10h4l3 3v3h-7 M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
  ["양팡프레시", "/fresh", "M5 19c0-8 6-14 15-14 0 9-6 15-14 15 M5 19l7-7"],
  ["오늘의 특가", "/deals", "M3 12V4h8l10 10-8 8L3 12z M7.5 7.5h.01"],
  ["양팡 랭킹", "/ranking", "M5 20V10 M12 20V4 M19 20v-7"],
  ["리퍼마켓", "/refurb", "M20 11a8 8 0 0 0-14.9-4 M4 4v4h4 M4 13a8 8 0 0 0 14.9 4 M20 20v-4h-4"],
  ["브랜드관", "/brands", "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"],
  ["기획전", "/events", "M4 10h16v10H4z M2 6h20v4H2z M12 6v14"],
  ["쿠폰존", "/coupons", "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M14 6v12"],
];

/** 홈. 섹션 순서·노출·제목은 home_section 테이블(관리자 > 홈 화면 구성)을 따른다. 보이는 섹션의 데이터만 불러온다 */
export default async function HomePage() {
  const { me, roots, policy } = await layoutData();
  const adult = me?.adultVerified ?? false;
  const sections = await homeSections();
  const holiday = (await currentSeason()) === "holiday";
  const [guide, xmas] = holiday ? await Promise.all([giftGuide(10), daysUntilChristmas()]) : [null, null];
  const kinds = new Set(sections.map((s) => s.kind));

  const [banners, deals, endsIn, exhibitions, ranking, fresh, best, fy, recent] = await Promise.all([
    kinds.has("BANNER") ? showingBanners() : Promise.resolve([]),
    kinds.has("DEALS") ? activeDealCards().then((d) => d.filter((x) => !x.soldOut).slice(0, 10)) : Promise.resolve([]),
    kinds.has("DEALS") ? dealEndsInMillis() : Promise.resolve(0),
    kinds.has("EXHIBITIONS") ? liveExhibitions().then((e) => e.slice(0, 4)) : Promise.resolve([]),
    kinds.has("RANKING") ? searchProducts({ excludeSoldOut: true }, "RANKING", 1, 10).then((r) => r.cards) : Promise.resolve([]),
    kinds.has("FRESH") ? searchProducts({ deliveryTypes: ["FRESH"], excludeSoldOut: true }, "SALES", 1, 10).then((r) => r.cards) : Promise.resolve([]),
    kinds.has("BEST") ? bestSellers(20) : Promise.resolve([]),
    kinds.has("FOR_YOU") && me ? forYou(me.id, 10) : Promise.resolve(null),
    kinds.has("RECENT") && me
      ? sql`select product_id from recent_view where member_id = ${me.id} order by viewed_at desc limit 10`.then((r) => cardsByIds(r.map((x) => x.product_id)))
      : Promise.resolve([]),
  ]);
  const forYouCards = fy ? await cardsByIds(fy.productIds) : [];
  const bannerPics = await Promise.all(banners.map((b) => forLink(b.linkUrl, 3)));
  const [dealPics, plusPics] = await Promise.all([forLink("/deals", 2), forLink("/plus", 2)]);
  const catPics = kinds.has("CATEGORIES") ? await Promise.all(roots.map((r) => categoryVisual(r.id))) : [];
  const exPics = await Promise.all(exhibitions.map((e) => exhibitionPhotos(e.id, 3)));

  return (
    <main className="flex-1">
      {holiday && xmas && (
        <HolidayHero pics={[guide?.[1]?.cards[0], guide?.[2]?.cards[0], guide?.[0]?.cards[0]].filter((c) => c != null).map((c) => c!.imageUrl)} days={xmas.days} millis={xmas.christmasAt.getTime() - xmas.now.getTime()} />
      )}
      <div className={holiday ? "pt-8 md:pt-12" : "pt-4 md:pt-8"}>
      {sections.map((s) => {
        switch (s.kind) {
          case "BANNER":
            return banners.length === 0 || holiday ? null : (
              <section key={s.kind} className="container-page mb-10 md:mb-14">
                <div className="grid gap-4 md:grid-cols-[7fr_5fr] md:gap-6">
                  <Carousel count={banners.length}>
                    {banners.map((b, i) =>
                      b.theme === "PLUS" ? (
                        <PlusPromo key={b.id} b={b} pics={bannerPics[i]} fee={policy.SHIPPING_FEE} />
                      ) : (
                        <Link key={b.id} href={b.linkUrl}
                          className={`relative flex h-52 w-full shrink-0 snap-start items-end overflow-hidden bg-gradient-to-r p-6 text-white md:h-[360px] md:p-11 ${themeGradient(b.theme)}`}>
                          {/* 배너가 가리키는 곳의 상품 사진 (PC: 펼친 카드 3장, 모바일: 한 장) */}
                          <div className="absolute right-10 top-1/2 hidden -translate-y-1/2 lg:block">
                            <Fan urls={bannerPics[i]} size="md" />
                          </div>
                          {bannerPics[i].length > 0 && (
                            <img src={bannerPics[i][0]} alt="" aria-hidden="true" loading="lazy"
                              className="absolute -right-4 -top-3 h-32 w-32 rotate-6 rounded-xl object-cover opacity-95 shadow-xl ring-4 ring-white/70 lg:hidden" />
                          )}
                          <div className="relative max-w-[62%] lg:max-w-[48%]">
                            {b.caption && <p className="text-xs font-medium tracking-[0.15em] opacity-90 md:text-sm">{b.caption}</p>}
                            <p className="mt-2 text-[26px] font-extrabold leading-tight tracking-tight md:text-[42px]">{b.title}</p>
                            {b.subtitle && <p className="mt-2 text-sm opacity-90 md:text-base">{b.subtitle}</p>}
                          </div>
                        </Link>
                      ),
                    )}
                  </Carousel>
                  <div className="hidden grid-rows-2 gap-6 md:grid">
                    <Link href="/deals" className="group relative flex flex-col justify-end overflow-hidden rounded-xl bg-brand-50 p-8 ring-1 ring-brand-100 transition-colors hover:bg-brand-100">
                      {dealPics.map((u, i) => (
                        <img key={i} src={u} alt="" aria-hidden="true" loading="lazy"
                          className={`absolute hidden h-28 w-28 rounded-xl object-cover shadow-lg ring-4 ring-white transition group-hover:rotate-0 lg:block ${i === 0 ? "right-24 top-6 -rotate-6" : "right-6 top-10 rotate-6"}`} />
                      ))}
                      <span className="relative text-sm font-bold text-brand-700">매일 아침 7시, 20개 한정</span>
                      <span className="relative mt-1 text-[26px] font-extrabold tracking-tight text-gray-900">오늘의 특가</span>
                      <span className="relative mt-1 text-sm text-gray-600">수량이 다 팔리면 끝나요 ›</span>
                    </Link>
                    <Link href="/plus" className="group relative flex flex-col justify-end overflow-hidden rounded-xl bg-sea-50 p-8 ring-1 ring-sea-100 transition-colors hover:bg-sea-100">
                      {plusPics.map((u, i) => (
                        <img key={i} src={u} alt="" aria-hidden="true" loading="lazy"
                          className={`absolute hidden h-28 w-28 rounded-xl object-cover shadow-lg ring-4 ring-white transition group-hover:rotate-0 lg:block ${i === 0 ? "right-24 top-6 -rotate-6" : "right-6 top-10 rotate-6"}`} />
                      ))}
                      <span className="relative text-sm font-bold text-sea-700">양팡플러스</span>
                      <span className="relative mt-1 text-[26px] font-extrabold tracking-tight text-gray-900">무료배송 + 회원가</span>
                      <span className="relative mt-1 text-sm text-gray-600">한 달 무료로 써 보기 ›</span>
                    </Link>
                  </div>
                </div>
              </section>
            );

          case "SHORTCUTS":
            return (
              <div key={s.kind}>
              <section className="container-page mb-10 md:mb-14" aria-label="바로가기">
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-8 md:gap-4 md:px-0">
                  {(holiday ? [GIFT_SHORTCUT, ...SHORTCUTS.slice(0, 7)] : SHORTCUTS).map(([label, href, d]) => (
                    <Link key={href} href={href} className="flex w-[68px] shrink-0 flex-col items-center gap-2 md:w-auto">
                      <span className={`flex h-[60px] w-[60px] items-center justify-center rounded-xl bg-white shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-md md:h-16 md:w-16 ${href === "/holiday" ? "text-evergreen-700 ring-holly" : "text-gray-800 ring-gray-200"}`}>
                        <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d={d} />
                        </svg>
                      </span>
                      <span className="whitespace-nowrap text-xs font-medium text-gray-800 md:text-sm">{label}</span>
                    </Link>
                  ))}
                </div>
              </section>
              {holiday && guide && (
                <section className="container-page mb-12 md:mb-16" aria-labelledby="home-gift">
                  <div className="mb-5 flex items-end justify-between">
                    <div>
                      <p className="text-xs font-bold tracking-wide text-evergreen-700 md:text-[13px]">✦ HOLIDAY GIFT GUIDE</p>
                      <h2 id="home-gift" className="section-title mt-1">누구에게 선물하세요?</h2>
                    </div>
                    <Link href="/holiday" className="text-sm font-medium text-gray-600 hover:text-gray-900">전체 보기 ›</Link>
                  </div>
                  <GiftGuide guide={guide} adult={adult} />
                </section>
              )}
              </div>
            );

          case "DEALS":
            return deals.length === 0 ? null : (
              <div key={s.kind}>
                <section
                  className={holiday ? "mb-12 bg-evergreen-900 py-10 text-white md:mb-16 md:py-12" : "container-page mb-12 md:mb-16"}
                  aria-labelledby="home-deals">
                  <div className={holiday ? "container-page" : ""}>
                    <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-2">
                      <div>
                        <p className={holiday ? "text-xs font-bold tracking-wide text-holly md:text-[13px]" : "section-kicker"}>
                          {holiday ? "✦ 연말 한정 · 매일 아침 7시 교체" : "매일 아침 7시, 수량 한정"}
                        </p>
                        <h2 id="home-deals" className="section-title mt-1">{s.title}</h2>
                      </div>
                      <span className={`mb-0.5 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-bold tabular-nums ${holiday ? "bg-white/10 text-white" : "bg-gray-900 text-white"}`}>
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></svg>
                        <Countdown millis={endsIn} /> 남음
                      </span>
                      <Link href="/deals" className={`mb-1 ml-auto text-sm font-medium ${holiday ? "text-white/80 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>전체 보기 ›</Link>
                    </div>
                    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:gap-5 md:px-0">
                      {deals.map((d) => {
                        const soldPct = d.quantity > 0 ? Math.round((d.sold * 100) / d.quantity) : 0;
                        return (
                          <Link key={d.dealId} href={`/products/${d.productId}?item=${d.itemId}`}
                            className={`yp-lift group w-44 shrink-0 overflow-hidden rounded-xl md:w-[236px] ${holiday ? "bg-white text-gray-900" : "card"}`}>
                            <div className="relative aspect-square overflow-hidden bg-gray-100">
                              <img src={d.imageUrl} alt={d.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" loading="lazy" />
                              <span className="off-badge absolute left-3 top-0">{d.discountRate}%</span>
                            </div>
                            <div className="p-3.5">
                              <p className="line-clamp-2 min-h-[2.6em] text-[13px] leading-[1.3] md:text-sm">{d.name}</p>
                              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
                                <span className="price text-[15px] text-sale md:text-base">{d.discountRate}%</span>
                                <span className="price text-[17px] md:text-lg">{num(d.dealPrice)}<span className="text-[13px] font-bold">원</span></span>
                              </p>
                              <del className="text-xs tabular-nums text-gray-400">{num(d.salePrice)}원</del>
                              <div className="mt-2.5">
                                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(6, soldPct)}%` }} />
                                </div>
                                <p className="mt-1 flex justify-between text-[11px] font-bold"><span className="text-brand-700">{soldPct}% 판매</span><span className="text-gray-500">{d.remaining}개 남음</span></p>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </section>

              </div>
            );

          case "CATEGORIES":
            return (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-cats">
                <h2 id="home-cats" className="section-title mb-4">{s.title}</h2>
                {/* 대분류마다 가장 많이 팔린 상품 사진 */}
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-8 md:gap-x-4 md:gap-y-6 md:px-0">
                  {roots.map((top, i) => (
                    <Link key={top.id} href={`/category/${top.id}`} className="group flex w-[76px] shrink-0 flex-col items-center gap-2 md:w-auto">
                      <span className="block aspect-square w-full overflow-hidden rounded-xl bg-gray-100 ring-1 ring-gray-200 transition group-hover:ring-2 group-hover:ring-brand-400">
                        {catPics[i] && <img src={catPics[i]!} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110" />}
                      </span>
                      <span className="text-center text-xs font-medium leading-tight text-gray-800 group-hover:text-brand-700 md:text-sm">{top.name}</span>
                    </Link>
                  ))}
                </div>
              </section>
            );

          case "EXHIBITIONS":
            return exhibitions.length === 0 ? null : (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-events">
                <div className="mb-4 flex items-end justify-between md:mb-5">
                  <h2 id="home-events" className="section-title">{s.title}</h2>
                  <Link href="/events" className="text-sm font-medium text-gray-600 hover:text-gray-900">전체 보기 ›</Link>
                </div>
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:px-0">
                  {exhibitions.map((e, i) => (
                    <Link key={e.id} href={`/events/${e.slug}`} className="yp-lift group flex w-64 shrink-0 flex-col overflow-hidden rounded-xl text-white md:w-auto">
                      <Strip urls={exPics[i]} height="h-28 md:h-32" />
                      <div className={`flex-1 bg-gradient-to-r p-5 ${themeGradient(e.theme)}`}>
                        <b className="line-clamp-2 text-xl leading-snug">{e.title}</b>
                        <p className="mt-1.5 line-clamp-1 text-xs opacity-90">{e.subtitle}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );

          case "FOR_YOU":
            return !fy || forYouCards.length === 0 ? null : (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-foryou">
                <div className="mb-4 md:mb-5">
                  <h2 id="home-foryou" className="section-title">{s.title.replace("회원님", me!.name + "님")}</h2>
                  <p className="mt-1 text-sm text-gray-600">
                    최근 둘러본{" "}
                    {fy.interests.map((n, i) => (
                      <span key={n.categoryId}>
                        <b className="font-semibold text-sea-700">{n.name}</b>
                        {i < fy.interests.length - 1 && " · "}
                      </span>
                    ))}{" "}
                    관심을 바탕으로 골랐어요
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:grid-cols-4 md:gap-x-5 lg:grid-cols-5">
                  {forYouCards.map((c) => (
                    <ProductCard key={c.productId} card={c} adultVerified={adult} />
                  ))}
                </div>
              </section>
            );

          case "RECENT":
            return recent.length === 0 ? null : (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-recent">
                <div className="mb-4 flex items-end justify-between md:mb-5">
                  <h2 id="home-recent" className="section-title">{s.title}</h2>
                  <Link href="/my/recent" className="text-sm font-medium text-gray-600 hover:text-gray-900">전체 보기 ›</Link>
                </div>
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:gap-5 md:px-0">
                  {recent.map((c) => (
                    <div key={c.productId} className="w-36 shrink-0 md:w-44">
                      <ProductCard card={c} adultVerified={adult} />
                    </div>
                  ))}
                </div>
              </section>
            );

          case "RANKING":
            return ranking.length === 0 ? null : (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-ranking">
                <div className="card grid gap-4 p-5 md:grid-cols-[280px_1fr] md:gap-10 md:p-10">
                  <div className="flex items-end justify-between md:flex-col md:items-start md:justify-start md:gap-3">
                    <div>
                      <p className="section-kicker">{holiday ? "✦ 연말 결산 · 10분마다 갱신" : "10분마다 새로 매기는"}</p>
                      <h2 id="home-ranking" className="section-title md:text-3xl md:leading-snug">{s.title}</h2>
                      <p className="mt-3 hidden text-sm leading-relaxed text-gray-600 md:block">판매량·리뷰·배송 속도를 함께 따져 정한 순위예요.</p>
                    </div>
                    <Link href="/ranking" className="text-sm text-gray-600 underline-offset-4 hover:underline md:btn-secondary md:mt-3 md:no-underline">TOP 100 보기</Link>
                  </div>
                  <ol className="grid md:grid-cols-2 md:gap-x-8">
                    {ranking.map((card, i) => (
                      <li key={card.productId} className={`border-b border-gray-100 last:border-0 md:[&:nth-last-child(2)]:border-0 ${i + 1 > 5 ? "hidden md:block" : ""}`}>
                        <Link href={`/products/${card.productId}`} className="group flex items-center gap-4 py-3">
                          <span className={`w-7 shrink-0 text-center text-2xl font-extrabold tabular-nums ${i + 1 <= 3 ? "text-gold" : "text-gray-300"}`}>{i + 1}</span>
                          <img src={card.imageUrl} alt={card.name} loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl bg-gray-100 object-cover md:h-[72px] md:w-[72px]" />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="truncate text-sm group-hover:underline">{card.name}</span>
                            <span className="flex items-baseline gap-1.5">
                              {card.discountRate > 0 && <b className="text-sm text-brand-600">{card.discountRate}%</b>}
                              <b className="text-base">{num(card.salePrice)}원</b>
                            </span>
                            {card.reviewCount > 0 && (
                              <span className="text-xs text-gray-500">
                                ★ {card.rating.toFixed(1)} · 리뷰 {num(card.reviewCount)}
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            );

          case "FRESH":
            return fresh.length === 0 ? null : (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-fresh">
                <div className="mb-4 flex items-end justify-between md:mb-5">
                  <div>
                    <p className="text-xs font-bold tracking-wide text-fresh md:text-[13px]">밤에 주문하면 새벽에</p>
                    <h2 id="home-fresh" className="section-title">{s.title}</h2>
                  </div>
                  <Link href="/fresh" className="text-sm font-medium text-gray-600 hover:text-gray-900">전체 보기 ›</Link>
                </div>
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:gap-5 md:px-0">
                  {fresh.map((c) => (
                    <div key={c.productId} className="w-36 shrink-0 md:w-[208px]">
                      <ProductCard card={c} adultVerified={adult} />
                    </div>
                  ))}
                </div>
              </section>
            );

          case "BEST":
            return (
              <section key={s.kind} className="container-page mb-12 md:mb-16" aria-labelledby="home-best">
                <div className="mb-4 flex items-end justify-between md:mb-5">
                  <h2 id="home-best" className="section-title">{s.title}</h2>
                  <Link href="/search?sort=sales" className="text-sm font-medium text-gray-600 hover:text-gray-900">더 보기 ›</Link>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:grid-cols-4 md:gap-x-5 lg:grid-cols-5">
                  {best.map((c) => (
                    <ProductCard key={c.productId} card={c} adultVerified={adult} />
                  ))}
                </div>
                {best.length === 0 && <p className="card p-8 text-center text-sm text-gray-500">상품 데이터가 없습니다.</p>}
              </section>
            );
          default:
            return null;
        }
      })}
      </div>
    </main>
  );
}
