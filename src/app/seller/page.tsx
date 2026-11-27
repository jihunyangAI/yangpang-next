import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, requireMe } from "@/lib/auth";
import { sellerOf } from "@/lib/seller/seller";
import { sellerOffers, sellerStats } from "@/lib/seller/queries";
import { latestSellerScore, sanctionHistory } from "@/lib/settlement";
import { fmtDate } from "@/lib/kst";
import { num } from "@/lib/format";

export async function generateMetadata() {
  const me = await getMe();
  const seller = me ? await sellerOf(me.id) : null;
  return { title: seller && (!seller.operating || !me?.isSeller) ? "입점 심사 - YangPang" : "셀러센터 - YangPang" };
}

const f1 = (n: number) => n.toFixed(1);

/** 셀러센터 홈 (입점 전이면 신청, 심사 중이면 안내) */
export default async function SellerHomePage() {
  const me = await requireMe();
  const seller = await sellerOf(me.id);
  if (!seller) redirect("/seller/apply");
  if (!seller.operating || !me.isSeller) {
    const rejected = seller.status === "REJECTED";
    return (
      <main className="flex-1 py-12">
        <div className="mx-auto w-full max-w-md card p-8 text-center text-sm">
          <p className="text-4xl">{rejected ? "🙅" : "⏳"}</p>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{rejected ? "입점 신청이 반려되었어요" : "입점 심사 중이에요"}</h1>
          <p className="mt-2 text-gray-500">{seller.name + " · 신청일 " + fmtDate(seller.createdAt)}</p>
          {!rejected && <p className="mt-4 text-xs text-gray-400">운영자 화면(관리자 › 판매자)에서 승인하면 셀러센터가 열립니다.</p>}
          <Link href="/" className="btn-outline mt-6">
            쇼핑 계속하기
          </Link>
        </div>
      </main>
    );
  }

  const [score, sanctions, stats, losing] = await Promise.all([
    latestSellerScore(seller.id),
    sanctionHistory(seller.id).then((r) => r.slice(0, 5)),
    sellerStats(seller.id),
    sellerOffers(seller.id, null, true).then((r) => r.slice(0, 10)),
  ]);

  return (
    <main>
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight">{seller.name + " 셀러센터"}</h1>

      {/* 판매 정지 안내 (M4 ⑥) */}
      {seller.suspended && (
        <div className="mb-4 rounded-lg bg-brand-600 p-4 text-white">
          <p className="font-bold">판매 정지 중이에요</p>
          <p className="mt-1 text-sm opacity-90">
            판매 중이던 상품이 모두 판매중지됐고, 상품·가격·광고를 바꿀 수 없어요. 이미 받은 주문의 발주·출고·반품 처리는 계속해 주세요. 사유는 아래 제재 이력에서 확인하고, 해제는 양팡 운영자에게 문의해 주세요 (연구용 모의).
          </p>
        </div>
      )}

      {/* 판매자 점수 (M4 ⑥) */}
      {score && (
        <section className="mb-4 grid gap-3 card p-4 md:grid-cols-[180px_1fr]">
          <div className="text-center md:border-r md:border-gray-100">
            <p className="text-xs text-gray-500">판매자 점수</p>
            <p className={`text-4xl font-extrabold ${score.score >= 85 ? "text-fresh" : score.score >= 60 ? "text-sea-600" : "text-brand-600"}`}>{f1(score.score)}</p>
            <p className="text-xs font-bold">{score.grade}</p>
            <p className="mt-1 text-[11px] text-gray-400">매일 다시 계산 · 아이템 위너 점수의 15%</p>
          </div>
          <dl className="grid gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-3">
              <dt className="text-gray-500">리뷰 평점 (40점)</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">{f1(score.ratingPart)}</dd>
              <dd className="text-gray-400">{score.ratingAvg == null ? "최근 90일 리뷰 없음" : `최근 90일 평균 ${score.ratingAvg}점 · ${score.reviewCount}개`}</dd>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <dt className="text-gray-500">판매자 귀책 반품·교환 (35점)</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">{f1(score.claimPart)}</dd>
              <dd className="text-gray-400">{`최근 30일 ${score.faultClaims}건 / 배송완료 ${score.delivered}개 (10% 이상이면 0점)`}</dd>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <dt className="text-gray-500">문의 48시간 답변 (25점)</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">{f1(score.inquiryPart)}</dd>
              <dd className="text-gray-400">{score.inquiries === 0 ? "최근 30일 위너 상품 문의 없음 (만점)" : `최근 30일 ${score.answered48h} / ${score.inquiries}건`}</dd>
            </div>
          </dl>
        </section>
      )}
      {sanctions.length > 0 && (
        <section className="mb-4 card">
          <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">제재 이력</h2>
          <ul className="divide-y divide-gray-100 text-xs">
            {sanctions.map((x) => (
              <li key={x.id} className="flex gap-3 px-4 py-2">
                <span className={`badge shrink-0 ${x.type === "LIFT" ? "bg-fresh/10 text-fresh" : x.type === "SUSPEND" ? "bg-brand-600 text-white" : "bg-gold/15 text-[#7a5b12]"}`}>{x.label}</span>
                <span className="min-w-0 flex-1">{x.reason}</span>
                <span className="shrink-0 text-gray-400">{fmtDate(x.createdAt) + (x.actor === "SYSTEM" ? " · 자동" : " · 운영자")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Link href="/seller/orders?status=PAID" className="card p-4 transition-shadow hover:shadow-md hover:ring-1 hover:ring-gray-300">
          <p className="text-xs text-gray-500">발주 확인 대기</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums tracking-tight text-sale">{stats.toConfirm}</p>
        </Link>
        <Link href="/seller/orders?status=PREPARING" className="card p-4 transition-shadow hover:shadow-md hover:ring-1 hover:ring-gray-300">
          <p className="text-xs text-gray-500">송장 등록 대기</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums tracking-tight">{stats.toShip}</p>
        </Link>
        <Link href="/seller/claims" className="card p-4 transition-shadow hover:shadow-md hover:ring-1 hover:ring-gray-300">
          <p className="text-xs text-gray-500">반품·교환 검수 대기</p>
          <p className={`mt-1 text-2xl font-extrabold tabular-nums tracking-tight ${stats.claimsWaiting > 0 ? "text-sale" : ""}`}>{stats.claimsWaiting}</p>
        </Link>
        <Link href="/seller/inquiries" className="card p-4 transition-shadow hover:shadow-md hover:ring-1 hover:ring-gray-300">
          <p className="text-xs text-gray-500">답변 대기 문의</p>
          <p className={`mt-1 text-2xl font-extrabold tabular-nums tracking-tight ${stats.unanswered > 0 ? "text-sale" : ""}`}>{stats.unanswered}</p>
        </Link>
        <div className="card p-4">
          <p className="text-xs text-gray-500">오늘 주문 금액</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums tracking-tight">{num(stats.salesToday) + "원"}</p>
        </div>
        <Link href="/seller/offers" className="card p-4 transition-shadow hover:shadow-md hover:ring-1 hover:ring-gray-300">
          <p className="text-xs text-gray-500">판매 오퍼</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums tracking-tight">{stats.offers}</p>
        </Link>
        <Link href="/seller/offers?losing=true" className="card p-4 transition-shadow hover:shadow-md hover:ring-1 hover:ring-gray-300">
          <p className="text-xs text-gray-500">아이템 위너</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums tracking-tight text-sea-600">
            <span>{stats.winning}</span>
            <span className="text-sm font-normal text-gray-400">{" / " + stats.offers}</span>
          </p>
        </Link>
      </div>

      <section className="mt-6 card">
        <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">
          위너가 아닌 상품 <span className="font-normal text-gray-400">(구매자에게 내 오퍼가 기본으로 보이지 않아요)</span>
        </h2>
        {losing.length === 0 && <p className="px-4 py-6 text-center text-gray-400">모든 오퍼가 위너예요 👏</p>}
        <ul className="divide-y divide-gray-100">
          {losing.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="min-w-0">
                <Link href={`/products/${o.productId}`} className="truncate font-medium hover:underline">
                  {o.productName}
                </Link>{" "}
                {o.optionText != null && <span className="text-xs text-gray-400">{o.optionText}</span>}
              </span>
              <span className="shrink-0 text-xs">
                내 가격 <b>{num(o.salePrice)}</b> · 최저 <b className="text-sale">{o.lowestOther == null ? "-" : num(o.lowestOther)}</b>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-6 card p-4 text-xs text-gray-500">
        <p className="font-bold text-gray-700">아이템 위너는 어떻게 정해지나요? (연구용 공개 기준)</p>
        <p className="mt-1">
          같은 옵션을 파는 판매자 중 점수가 가장 높은 오퍼 하나가 상품 페이지에 기본으로 보입니다. 점수 = 가격 경쟁력 60% + 배송(양팡 물류 100 / 판매자배송 40) 25% + 판매자 점수 15%. 품절이면 위너가 될 수 없어요. 상품 이름·사진·리뷰는 같은 상품을 파는 판매자 모두가 함께 씁니다.
        </p>
      </section>
    </main>
  );
}
