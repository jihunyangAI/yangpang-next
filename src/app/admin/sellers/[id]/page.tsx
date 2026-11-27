import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { adminSeller, SELLER_TYPE_LABEL } from "@/lib/admin/sellers";
import { latestSellerScore, sanctionHistory, sellerScoreTrend, settlementList } from "@/lib/settlement";
import { fmtDateTime } from "@/lib/kst";
import { num } from "@/lib/format";
import { liftSellerAction, suspendSellerAction, warnSellerAction } from "@/app/actions/admin1";

export const metadata = { title: "판매자 상세 - YangPang 관리자" };

const mmdd = (d: string) => `${d.slice(5, 7)}.${d.slice(8, 10)}`;
const one = (n: number) => n.toFixed(1);

/** 판매자 상세: 점수·제재·정산 (Java admin/seller-detail.html) */
export default async function AdminSellerDetailPage({ params }: PageProps<"/admin/sellers/[id]">) {
  await requireAdmin();
  const id = Number((await params).id);
  const s = Number.isInteger(id) ? await adminSeller(id) : null;
  if (!s) notFound();
  const [score, trend, sanctions, settlements] = await Promise.all([latestSellerScore(id), sellerScoreTrend(id, 30), sanctionHistory(id), settlementList(id, 8)]);
  const active = s.status === "ACTIVE";
  const suspended = s.status === "SUSPENDED";
  return (
    <main className="space-y-5">
      <div>
        <Link href="/admin/sellers" className="text-xs text-gray-500 hover:underline">
          ‹ 판매자 목록
        </Link>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
          <span>{s.name}</span>
          <span className={`badge ml-1 align-middle ${suspended ? "bg-brand-600 text-white" : active ? "bg-fresh/10 text-fresh" : "bg-gray-100 text-gray-500"}`}>
            {suspended ? "판매 정지" : active ? "판매 중" : s.status}
          </span>
        </h1>
        <p className="text-xs text-gray-500">{`${SELLER_TYPE_LABEL[s.seller_type] ?? s.seller_type} · ${s.business_no} · 대표 ${s.ceo_name}`}</p>
      </div>

      <section className="card p-4">
        <h2 className="mb-2 font-bold">
          판매자 점수{" "}
          <span className="text-xs font-normal text-gray-400">
            리뷰 평점 40 + 판매자 귀책 반품·교환 35 + 문의 48시간 답변 25 · 매일 계산 · 40점 미만이면 자동 경고(7일에 한 번)
          </span>
        </h2>
        {score == null ? (
          <p className="text-sm text-gray-400">아직 계산 전이에요 (양팡 직매입은 계산하지 않아요)</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-[160px_1fr]">
            <div className="text-center">
              <p className="text-4xl font-extrabold">{one(score.score)}</p>
              <p className="text-sm font-bold">{score.grade}</p>
            </div>
            <div>
              <dl className="grid gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-lg bg-gray-50 p-2">
                  <dt className="text-gray-500">리뷰 평점</dt>
                  <dd>
                    <b>{one(score.ratingPart)} / 40</b>{" "}
                    <span className="text-gray-400">{score.ratingAvg == null ? "리뷰 없음" : `${score.ratingAvg}점 · ${score.reviewCount}개`}</span>
                  </dd>
                </div>
                <div className="rounded-lg bg-gray-50 p-2">
                  <dt className="text-gray-500">판매자 귀책 반품·교환</dt>
                  <dd>
                    <b>{one(score.claimPart)} / 35</b> <span className="text-gray-400">{`${score.faultClaims}건 / ${score.delivered}개`}</span>
                  </dd>
                </div>
                <div className="rounded-lg bg-gray-50 p-2">
                  <dt className="text-gray-500">문의 48시간 답변</dt>
                  <dd>
                    <b>{one(score.inquiryPart)} / 25</b> <span className="text-gray-400">{`${score.answered48h} / ${score.inquiries}건`}</span>
                  </dd>
                </div>
              </dl>
              {trend.length > 1 && (
                <div className="mt-3 flex h-16 items-end gap-px" role="img" aria-label="최근 30일 점수 추이">
                  {trend.map((t) => (
                    <div key={t.day} className="flex-1 rounded-t bg-brand-400" style={{ height: `${t.score}%` }} title={one(t.score)}></div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">
          제재 <span className="text-xs font-normal text-gray-400">사유 5자 이상 · 판매 정지는 판매 중인 오퍼를 모두 멈추고, 해제하면 그 오퍼만 되살려요</span>
        </h2>
        {s.seller_type !== "DIRECT" && (
          <div className="grid gap-2 md:grid-cols-3">
            <form action={warnSellerAction.bind(null, s.id)} className="flex gap-2">
              <input name="reason" required minLength={5} maxLength={300} className="input h-9 min-w-0 flex-1 text-sm" placeholder="경고 사유" aria-label="경고 사유" />
              <button className="btn-outline h-9 shrink-0 px-3 text-sm">경고</button>
            </form>
            {active && (
              <form action={suspendSellerAction.bind(null, s.id)} className="flex gap-2">
                <input name="reason" required minLength={5} maxLength={300} className="input h-9 min-w-0 flex-1 text-sm" placeholder="판매 정지 사유" aria-label="판매 정지 사유" />
                <button className="h-9 shrink-0 rounded-lg bg-brand-600 px-3 text-sm font-bold text-white hover:bg-brand-700">판매 정지</button>
              </form>
            )}
            {suspended && (
              <form action={liftSellerAction.bind(null, s.id)} className="flex gap-2">
                <input name="reason" required minLength={5} maxLength={300} className="input h-9 min-w-0 flex-1 text-sm" placeholder="해제 사유" aria-label="해제 사유" />
                <button className="btn-primary h-9 shrink-0 px-3 text-sm">정지 해제</button>
              </form>
            )}
          </div>
        )}
        <ul className="mt-3 divide-y divide-gray-100 text-xs">
          {sanctions.length === 0 && <li className="py-3 text-gray-400">제재 이력이 없어요</li>}
          {sanctions.map((x) => (
            <li key={x.id} className="flex gap-3 py-2">
              <span
                className={`badge shrink-0 ${x.type === "LIFT" ? "bg-fresh/10 text-fresh" : x.type === "SUSPEND" ? "bg-brand-600 text-white" : "bg-gold/15 text-[#7a5b12]"}`}
              >
                {x.label}
              </span>
              <span className="min-w-0 flex-1">{x.reason + (x.offers > 0 ? ` (오퍼 ${x.offers}개 멈춤)` : "")}</span>
              <span className="shrink-0 text-gray-400">{fmtDateTime(x.createdAt) + (x.actor === "SYSTEM" ? " · 자동" : " · 운영자")}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">최근 정산</h2>
        <table className="w-full text-left text-xs">
          <tbody className="divide-y divide-gray-100">
            {settlements.length === 0 && (
              <tr>
                <td className="px-4 py-4 text-gray-400">정산 내역이 없어요</td>
              </tr>
            )}
            {settlements.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2">{`${mmdd(r.periodStart)} ~ ${mmdd(r.lastDay)}`}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.itemCount}개</td>
                <td className="px-4 py-2 text-right tabular-nums">판매 {num(r.salesAmount)}</td>
                <td className="px-4 py-2 text-right tabular-nums">수수료 {num(r.commission)}</td>
                <td className="px-4 py-2 text-right tabular-nums">광고 {num(r.adCost)}</td>
                <td className="px-4 py-2 text-right font-bold">{num(r.payout)}원</td>
                <td className="px-4 py-2">{r.paid ? "지급 완료" : "지급 예정"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
