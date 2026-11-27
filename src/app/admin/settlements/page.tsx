import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { settlementBySeller, settlementWeeks } from "@/lib/admin/sellers";
import { num } from "@/lib/format";

export const metadata = { title: "정산 현황 - YangPang 관리자" };

const ymd = (d: string) => d.slice(0, 10).replaceAll("-", ".");

/** 정산 현황: 주별 합계, 판매자별 누적 (Java AdminReportController.settlements, admin/settlements.html) */
export default async function AdminSettlementsPage() {
  await requireAdmin();
  const [weeks, bySeller] = await Promise.all([settlementWeeks(), settlementBySeller()]);
  return (
    <main className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">정산 현황</h1>
        <p className="text-xs text-gray-500">
          판매자별 주 단위 정산(구매확정 기준, 수수료 10% · 물류 대행 +5% · 광고비 차감). 양팡 수익 = 수수료 + 광고비. 모두 모의 금액이에요. 양팡 직매입은 정산하지 않아요.
        </p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">주</th>
              <th className="px-3 py-2 text-right tabular-nums">판매자</th>
              <th className="px-3 py-2 text-right tabular-nums">상품</th>
              <th className="px-3 py-2 text-right tabular-nums">판매금액</th>
              <th className="px-3 py-2 text-right tabular-nums">수수료</th>
              <th className="px-3 py-2 text-right tabular-nums">광고비</th>
              <th className="px-3 py-2 text-right tabular-nums">지급액</th>
              <th className="px-3 py-2 text-right tabular-nums">양팡 수익</th>
              <th className="px-3 py-2">지급</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {weeks.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-gray-400">
                  정산 내역이 없어요 (시뮬레이터가 지난주까지 구매확정분을 정산해요)
                </td>
              </tr>
            )}
            {weeks.map((w) => (
              <tr key={w.period_start}>
                <td className="px-3 py-2">{ymd(w.period_start)} 주</td>
                <td className="px-3 py-2 text-right tabular-nums">{w.sellers}</td>
                <td className="px-3 py-2 text-right tabular-nums">{w.items}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(w.sales)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(w.commission)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(w.ad_cost)}</td>
                <td className="px-3 py-2 text-right font-bold tabular-nums">{num(w.payout)}</td>
                <td className="px-3 py-2 text-right text-brand-700">{num(w.commission + w.ad_cost)}</td>
                <td className="px-3 py-2">{`${w.paid} / ${w.sellers} 지급`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card overflow-x-auto">
        <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">판매자별 누적</h2>
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">판매자</th>
              <th className="px-3 py-2 text-right tabular-nums">정산 주</th>
              <th className="px-3 py-2 text-right tabular-nums">판매금액</th>
              <th className="px-3 py-2 text-right tabular-nums">수수료</th>
              <th className="px-3 py-2 text-right tabular-nums">광고비</th>
              <th className="px-3 py-2 text-right tabular-nums">지급액</th>
              <th className="px-3 py-2 text-right tabular-nums">지급 예정</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {bySeller.map((s) => (
              <tr key={s.id}>
                <td className="px-3 py-2">
                  <Link href={`/admin/sellers/${s.id}`} className="text-brand-700 hover:underline">
                    {s.name}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{s.weeks}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(s.sales)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(s.commission)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(s.ad_cost)}</td>
                <td className="px-3 py-2 text-right font-bold tabular-nums">{num(s.payout)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(s.scheduled)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
