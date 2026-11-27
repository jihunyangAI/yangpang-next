import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { benefitActive, billings, findMembership, MEMBERSHIP_STATUS_LABEL, plusSavings } from "@/lib/membership";
import { fmtDate } from "@/lib/kst";
import { num } from "@/lib/format";
import { MyNav } from "@/components/MyNav";
import { undoCancelPlusAction } from "@/app/actions/plus";

export const metadata = { title: "양팡플러스 관리 - YangPang" };

/** 마이양팡 > 양팡플러스 관리 (MY-08) */
export default async function MyPlusPage() {
  const me = await requireMe();
  const m = await findMembership(me.id);
  const [savings, bills] = m ? await Promise.all([plusSavings(m), billings(m.id)]) : [null, null];
  const active = m != null && benefitActive(m);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="plus" />
        <section className="min-w-0 max-w-2xl flex-1 space-y-4 text-sm">
          <h1 className="text-xl font-bold">양팡플러스</h1>

          {!active && (
            <div className="rounded-lg bg-plus/10 p-6 text-center">
              <p className="text-lg font-bold">{m == null ? "아직 양팡플러스 회원이 아니에요" : "멤버십이 해지되었어요"}</p>
              <Link href="/plus" className="btn mt-4 bg-plus text-white">혜택 보러 가기</Link>
            </div>
          )}

          {active && m && savings && (
            <>
              <div className="rounded-lg bg-gradient-to-r from-plus to-indigo-500 p-6 text-white">
                <p className="text-sm opacity-90">{MEMBERSHIP_STATUS_LABEL[m.status]}</p>
                <p className="mt-1 text-2xl font-black">
                  이번 기간 <span>{num(savings.total)}</span>원 아꼈어요
                </p>
                <p className="mt-1 text-xs opacity-90">회원가 {num(savings.priceSaving)}원 + 무료배송 {num(savings.shippingSaved)}원</p>
              </div>
              <dl className="space-y-2 rounded-lg border border-gray-200 p-4">
                <div className="flex justify-between"><dt className="text-gray-500">가입일</dt><dd>{fmtDate(m.startedAt)}</dd></div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">이번 기간</dt>
                  <dd>{fmtDate(m.currentPeriodStart)} ~ {fmtDate(m.currentPeriodEnd)}</dd>
                </div>
                {m.status === "ACTIVE" && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">다음 결제일 (모의)</dt>
                    <dd>{fmtDate(m.currentPeriodEnd)} · {num(m.monthlyFee)}원</dd>
                  </div>
                )}
                {m.status === "CANCELED" && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">혜택 종료일</dt>
                    <dd className="font-semibold text-sale">{fmtDate(m.currentPeriodEnd)}</dd>
                  </div>
                )}
              </dl>
              <div className="flex gap-2">
                {m.status === "ACTIVE" && <Link href="/my/plus/cancel" className="btn-outline">해지하기</Link>}
                {m.status === "CANCELED" && (
                  <form action={undoCancelPlusAction}>
                    <button className="btn bg-plus text-white">해지 신청 취소</button>
                  </form>
                )}
              </div>
            </>
          )}

          {bills && bills.length > 0 && (
            <div className="rounded-lg border border-gray-200">
              <p className="border-b border-gray-100 px-4 py-3 font-bold">
                청구 내역 <span className="font-normal text-gray-400">(모의 · 실제 결제 없음)</span>
              </p>
              <ul className="divide-y divide-gray-100">
                {bills.map((b, i) => (
                  <li key={i} className="flex justify-between px-4 py-2">
                    <span>{fmtDate(b.billedAt)} · {b.kindLabel}</span>
                    <b>{num(b.amount)}원</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
