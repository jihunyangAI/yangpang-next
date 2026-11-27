import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { sql } from "@/lib/db";
import { getMe } from "@/lib/auth";
import { layoutData } from "@/lib/layout-data";
import { isWished, productDetail, recordProductView, subscribable } from "@/lib/product-detail";
import { cardsByIds } from "@/lib/catalog";
import { coViewed } from "@/lib/reco";
import { num, ratingPercent } from "@/lib/format";
import { ProductCard } from "@/components/ProductCard";
import { Countdown } from "@/components/client/Countdown";
import { BuyForm, Gallery, OtherOffers, ProductCoupons } from "@/components/client/ProductClient";
import { ReviewsSection } from "@/components/client/ReviewsSection";
import { InquiriesSection } from "@/components/client/InquiriesSection";
import { PartnersLinkButton } from "@/components/client/PartnersLink";
import { ReviewSummaryAI } from "@/components/client/ReviewSummaryAI";
import { currentSeason } from "@/lib/season";
import { now } from "@/lib/clock";
import { arrivalDate } from "@/lib/delivery";
import { kstDate } from "@/lib/kst";

export async function generateMetadata({ params }: PageProps<"/products/[id]">) {
  const id = Number((await params).id);
  const r = Number.isFinite(id) ? await sql`select name from product where id = ${id}` : [];
  return { title: (r[0]?.name ?? "상품") + " - YangPang" };
}

/** 상품 상세 (기획서 P-01~P-08) */
export default async function ProductPage({ params, searchParams }: PageProps<"/products/[id]">) {
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  const sp = await searchParams;
  const item = typeof sp.item === "string" ? Number(sp.item) : null;
  const me = await getMe();
  const { policy, aiEnabled } = await layoutData();

  // 19세 이상 상품은 성인 인증한 회원만 (그 밖에는 연령 확인 화면)
  const adult = await sql`select adult from product where id = ${id}`;
  if (adult.length > 0 && adult[0].adult && !me?.adultVerified) {
    return (
      <main className="flex-1 py-16">
        <div className="mx-auto w-full max-w-md px-4 text-center text-sm">
          <span className="inline-flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-rose-500 text-3xl font-black text-rose-600">19</span>
          <h1 className="mt-4 text-xl font-extrabold tracking-tight">19세 이상만 볼 수 있는 상품이에요</h1>
          <p className="mt-2 text-gray-500">청소년 보호를 위해 성인 인증을 한 회원만 상품 정보를 보고 살 수 있어요 (연구용 모의 인증).</p>
          {me ? (
            <Link href={`/adult-verify?continue=${encodeURIComponent("/products/" + id)}`} className="btn-primary mt-6 h-11 px-6">성인 인증하기</Link>
          ) : (
            <Link href={`/login?continue=${encodeURIComponent("/adult-verify?continue=/products/" + id)}`} className="btn-primary mt-6 h-11 px-6">로그인하고 성인 인증하기</Link>
          )}
          <p className="mt-4"><Link href="/" className="text-gray-500 underline">홈으로</Link></p>
        </div>
      </main>
    );
  }

  const p = await productDetail(id, item);
  if (!p) notFound();
  const [canSubscribe, wished, co] = await Promise.all([
    subscribable(id),
    me ? isWished(me.id, id) : Promise.resolve(false),
    coViewed(id, 12).then(cardsByIds),
  ]);
  after(() => recordProductView(id, me?.id ?? null)); // 조회 수(랭킹 지표)·최근 본 상품·행동 로그
  const o = p.offer;
  // 홀리데이 시즌: 수도권 도착 예정일이 12/24 이전이면 "크리스마스 전 도착 보장" (시뮬레이션 시계 기준)
  const [season, t] = await Promise.all([currentSeason(), now()]);
  const beforeXmas = season === "holiday" && o.deliveryType !== "INSTALL" && arrivalDate(o.deliveryType, "METRO", t) <= `${kstDate(t).slice(0, 4)}-12-24`;
  const adultOk = me?.adultVerified ?? false;

  const optionLink = (itemId: number) => `/products/${p.productId}?item=${itemId}`;
  const optionClass = (selected: boolean, soldOut: boolean) =>
    selected ? "border-brand-600 font-bold text-brand-700 ring-1 ring-brand-600" : soldOut ? "border-gray-200 text-gray-400 line-through" : "border-gray-200 hover:border-gray-400";

  return (
    <main className="flex-1 pb-24 md:pb-0">
      <div className="container-page py-4 md:py-6">
        {/* 브레드크럼 */}
        <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs text-gray-500">
          <Link href="/" className="hover:underline">홈</Link>
          {p.breadcrumb.map((n) => (
            <span key={n.id} className="contents">
              <span>›</span>
              <Link href={`/category/${n.id}`} className="hover:underline">{n.name}</Link>
            </span>
          ))}
        </nav>

        <div className="md:grid md:grid-cols-2 md:gap-14">
          <Gallery key={p.productId} images={p.images} name={p.name} />

          {/* 구매 영역 */}
          <section id="buy-box" className="mt-6 md:mt-0">
            {p.brandName && (
              <Link href={`/brands/${p.brandId}`} className="text-sm font-bold text-sea-600 hover:underline">{p.brandName} 브랜드관 ›</Link>
            )}
            <h1 className="mt-1.5 text-[22px] font-extrabold tracking-tight leading-snug md:text-[28px]">{p.name}</h1>
            {p.reviewCount > 0 && (
              <a href="#reviews" className="mt-2 flex items-center gap-1.5 text-sm text-gray-500">
                <span className="stars"><span style={{ width: `${ratingPercent(p.rating)}%` }}></span></span>
                <span>{p.rating.toFixed(1)}</span>
                <span className="text-gray-600 underline underline-offset-4">{num(p.reviewCount)}개 상품평</span>
              </a>
            )}

            {/* 가격 */}
            <div className="mt-5 border-b border-gray-200 pb-5">
              {o.deal ? (
                <>
                  <Link href="/deals" className="mb-3 flex items-center gap-3 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700 ring-1 ring-brand-100">
                    <b>오늘의 특가</b>
                    <span className="tabular-nums"><Countdown millis={o.deal.endsInMillis} /> 남음</span>
                    <span className="ml-auto text-xs">{o.deal.remaining}개 남음 · 1회 {o.deal.maxPerOrder}개까지</span>
                  </Link>
                  <div className="mb-2">
                    <del className="text-sm tabular-nums text-gray-400">{num(o.salePrice)}원</del>
                    <p className="price flex items-baseline gap-2.5 text-[28px] md:text-[32px]">
                      <span className="text-sale">{o.deal.discountRate}%</span>
                      <span><span>{num(o.deal.dealPrice)}</span>원</span>
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${o.deal.soldPercent}%` }}></div>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{o.deal.soldPercent}% 판매됨</p>
                  </div>
                </>
              ) : (
                <>
                  {o.discountRate > 0 && <del className="text-sm tabular-nums text-gray-400">{num(o.listPrice)}원</del>}
                  <p className="price flex items-baseline gap-2.5 text-[28px] md:text-[32px]">
                    {o.discountRate > 0 && <span className="text-sale">{o.discountRate}%</span>}
                    <span><span>{num(o.salePrice)}</span>원</span>
                  </p>
                </>
              )}
              {/* 회원가는 조건(유료 멤버십)을 함께 표시한다 */}
              {o.plusPrice != null && (
                <Link href="/plus" className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="badge bg-sea-100 py-1 text-sea-700">양팡플러스</span>
                  <b className="text-plus">회원가 {num(o.plusPrice)}원</b>
                  <span className="text-xs text-gray-500">월 {num(policy.PLUS_MONTHLY_FEE)}원 유료 멤버십 회원 전용 ›</span>
                </Link>
              )}
              {o.bizPrice != null && me?.isBiz && (
                <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="badge bg-gray-900 py-1 text-white">비즈</span>
                  <b>사업자 회원가 {num(o.bizPrice)}원</b>
                  <span className="text-xs text-gray-500">장바구니·주문서에 자동 적용 · 세금계산서 요청 가능</span>
                </p>
              )}
              {o.bizPrice != null && !me?.isBiz && <p className="mt-1 text-xs text-gray-500">사업자 회원가가 있는 상품이에요 (비즈 회원 전용)</p>}
            </div>

            {/* 쿠폰 받기 (기획서 P-06) */}
            <ProductCoupons productId={p.productId} />

            {/* 배송 */}
            <div className="card mt-4 space-y-1.5 px-5 py-4 text-sm">
              <div className="flex items-center gap-2">
                <span className={`badge ${o.deliveryType === "FRESH" ? "bg-fresh/10 text-fresh" : o.deliveryType === "SELLER" ? "bg-gray-100 text-gray-600" : "bg-sea-100 text-sea-700"}`}>{o.deliveryLabel}</span>
                <span className={`font-bold ${o.deliveryType === "SELLER" ? "text-gray-700" : "text-arrival"}`}>{o.arrivalText}</span>
                {o.deliveryType === "GLOBAL" && <span className="text-xs text-gray-500">해외 배송</span>}
              </div>
              {beforeXmas && (
                <p className="text-xs font-bold text-evergreen-700"><span aria-hidden="true">✦ </span>크리스마스 전 도착 보장</p>
              )}
              {o.cutoffText && (
                <p className="text-xs text-gray-500"><b className="text-brand-600">{o.cutoffText}</b></p>
              )}
              <p className="text-xs text-gray-500">{o.shippingText}</p>
              {o.deliveryType === "GLOBAL" && (
                <p className="text-xs text-gray-500">
                  🌏 양팡직구: 주문할 때 <b>개인통관고유부호</b>가 필요해요 · <span>단순 변심 반품은 해외 반송비 {num(policy.GLOBAL_RETURN_FEE)}원</span>
                </p>
              )}
              <div className="text-xs text-gray-500">
                판매자: <b className="text-gray-700">{o.sellerName}</b> <span>({o.sellerTypeLabel})</span>
                {o.offerCount > 1 && <OtherOffers key={o.itemId} itemId={o.itemId} count={o.offerCount} />}
              </div>
            </div>

            {/* 옵션 */}
            {p.option1Name != null && (
              <div className="mt-5 space-y-4">
                <div>
                  <p className="mb-2.5 text-sm font-bold">
                    <span>{p.option1Name}</span> · <span className="font-normal text-gray-600">{o.optionText}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {p.option1Choices.map((c) => (
                      <Link key={c.value} href={optionLink(c.itemId)} scroll={false} replace className={`rounded-lg border bg-white px-4 py-2.5 text-sm ${optionClass(c.selected, c.soldOut)}`}>
                        {c.value}
                      </Link>
                    ))}
                  </div>
                </div>
                {p.option2Choices.length > 0 && (
                  <div>
                    <p className="mb-2.5 text-sm font-bold">{p.option2Name}</p>
                    <div className="flex flex-wrap gap-2">
                      {p.option2Choices.map((c) => (
                        <Link key={c.itemId} href={optionLink(c.itemId)} scroll={false} replace className={`min-w-12 rounded-lg border bg-white px-4 py-2.5 text-center text-sm ${optionClass(c.selected, c.soldOut)}`}>
                          {c.value}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 수량 / 버튼 */}
            <BuyForm key={o.vendorItemId} productId={p.productId} vendorItemId={o.vendorItemId} maxQuantity={o.maxQuantity} stock={o.stock}
              soldOut={o.soldOut} wished={wished} loggedIn={me != null} partnersButton={<PartnersLinkButton productId={p.productId} />} />

            {/* 정기배송 (P-10): 재구매 주기가 있는 카테고리 상품만 */}
            {canSubscribe && !o.soldOut && (
              <form action="/subscriptions/new" method="get" className="mt-4 rounded-xl border border-fresh/25 bg-fresh/5 p-4 text-sm">
                <input type="hidden" name="vendorItemId" value={o.vendorItemId} />
                <p className="font-bold text-fresh">
                  정기배송 <span className="font-normal">· 상품 금액 {policy.SUBSCRIPTION_DISCOUNT_PERCENT}% 할인, 자동 주문</span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <select name="cycle" defaultValue="2" className="input h-9 w-auto py-0 text-sm" aria-label="배송 주기">
                    <option value="1">1주마다</option>
                    <option value="2">2주마다</option>
                    <option value="4">4주마다</option>
                  </select>
                  <select name="quantity" className="input h-9 w-auto py-0 text-sm" aria-label="정기배송 수량">
                    {Array.from({ length: Math.min(o.maxQuantity, 10) }, (_, i) => i + 1).map((q) => (
                      <option key={q} value={q}>{q}개</option>
                    ))}
                  </select>
                  <button className="btn-outline h-9 border-fresh bg-white px-4 text-fresh hover:bg-fresh/5">정기배송 신청</button>
                </div>
              </form>
            )}
          </section>
        </div>

        {/* 탭 */}
        <nav className="sticky top-[112px] z-20 mt-12 grid grid-cols-4 border-b border-gray-200 bg-white/95 text-center text-sm backdrop-blur md:top-[149px] md:text-base">
          <a href="#detail" className="-mb-px border-b-[3px] border-brand-600 py-3.5 font-bold text-brand-600">상품 정보</a>
          <a href="#reviews" className="py-3.5 text-gray-700 hover:text-gray-900">상품평</a>
          <a href="#qna" className="py-3.5 text-gray-700 hover:text-gray-900">상품문의</a>
          <a href="#policy" className="py-3.5 text-gray-700 hover:text-gray-900">배송·반품</a>
        </nav>

        <section id="detail" className="scroll-mt-32 py-8">
          <div className="card mx-auto max-w-3xl p-6 text-sm leading-relaxed text-gray-700 md:p-10" dangerouslySetInnerHTML={{ __html: p.descriptionHtml ?? "" }} />
          <div className="mx-auto mt-8 max-w-3xl">
            <h3 className="mb-2 font-bold">필수 표기정보</h3>
            <table className="w-full border-t border-gray-300 text-sm">
              <tbody>
                {p.notice.map(([k, v]) => (
                  <tr key={k} className="border-b border-gray-200">
                    <th className="w-40 bg-gray-50 px-3 py-2 text-left font-medium text-gray-600">{k}</th>
                    <td className="px-3 py-2">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="reviews" className="scroll-mt-32 border-t border-gray-200 py-8">
          <h2 className="section-title mb-4">상품평</h2>
          {/* AI 리뷰 요약 (API 키가 있고 리뷰 5개 이상일 때) */}
          {aiEnabled && p.reviewCount >= 5 && <ReviewSummaryAI productId={p.productId} />}
          <ReviewsSection productId={p.productId} />
        </section>

        <section id="qna" className="scroll-mt-32 border-t border-gray-200 py-8">
          <h2 className="section-title mb-4">상품문의</h2>
          <InquiriesSection productId={p.productId} />
        </section>

        <section id="policy" className="scroll-mt-32 border-t border-gray-200 py-8 text-sm text-gray-700">
          <h2 className="section-title mb-4">배송 · 교환 · 반품 안내</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>{o.shippingText}</li>
            <li>단순 변심 반품: 상품 수령 후 {policy.RETURN_WINDOW_DAYS}일 이내 (양팡플러스 회원의 양팡배송 상품은 {policy.PLUS_RETURN_WINDOW_DAYS}일 무료 반품)</li>
            <li>상품 불량·오배송: 판매자 부담으로 교환·반품</li>
            <li>반품 불가: 사용·훼손된 상품, 신선식품, 주문 제작 상품</li>
          </ul>
          <h3 className="mb-2 mt-6 font-bold">판매자 정보 (가짜 정보)</h3>
          <table className="w-full border-t border-gray-300">
            <tbody>
              {[
                ["상호", o.sellerName],
                ["대표자", o.sellerCeo],
                ["사업자등록번호", o.sellerBusinessNo],
                ["사업장 소재지", o.sellerAddress],
                ["연락처", o.sellerPhone],
              ].map(([k, v], i) => (
                <tr key={k} className="border-b border-gray-200">
                  <th className={`${i === 0 ? "w-40 " : ""}bg-gray-50 px-3 py-2 text-left font-medium text-gray-600`}>{k}</th>
                  <td className="px-3 py-2">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 이 상품을 본 회원들이 함께 본 상품 */}
        {co.length > 0 && (
          <section className="border-t border-gray-200 py-8" aria-labelledby="co-viewed">
            <h2 id="co-viewed" className="section-title mb-5">이 상품을 본 분들이 함께 본 상품</h2>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:gap-5 md:px-0">
              {co.map((c) => (
                <div key={c.productId} className="w-36 shrink-0 md:w-44"><ProductCard card={c} adultVerified={adultOk} /></div>
              ))}
            </div>
          </section>
        )}

        {/* 같은 카테고리 인기 상품 */}
        {p.related.length > 0 && (
          <section className="border-t border-gray-200 py-8">
            <h2 className="section-title mb-5">이 카테고리 인기 상품</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-6">
              {p.related.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adultOk} />)}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
