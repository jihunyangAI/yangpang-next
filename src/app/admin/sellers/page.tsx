import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { sellersForAdmin } from "@/lib/admin/sellers";
import { approveSellerAction, recomputeScoresAction, recomputeWinnersAction, rejectSellerAction } from "@/app/actions/admin1";

export const metadata = { title: "판매자 - YangPang 관리자" };

const STATUS_BADGE: Record<string, [string, string]> = {
  ACTIVE: ["bg-fresh/10 text-fresh", "승인"],
  PENDING: ["bg-gold/15 text-[#7a5b12]", "심사중"],
  SUSPENDED: ["bg-brand-600 text-white", "판매 정지"],
};

/** 판매자 목록, 입점 승인·반려, 점수·위너 재계산 (Java admin/sellers.html) */
export default async function AdminSellersPage() {
  await requireAdmin();
  const sellers = await sellersForAdmin();
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight" title="상호를 누르면 점수·제재·정산을 볼 수 있어요">
          판매자 <span className="text-base font-normal text-gray-500">{sellers.length}곳</span>
        </h1>
        <div className="flex gap-2">
          <form action={recomputeScoresAction}>
            <button className="btn-outline bg-white">판매자 점수 지금 계산</button>
          </form>
          <form action={recomputeWinnersAction}>
            <button className="btn-outline bg-white">아이템 위너 전체 재계산</button>
          </form>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">번호</th>
              <th className="px-3 py-2">상호 / 유형</th>
              <th className="px-3 py-2">사업자번호 · 대표</th>
              <th className="px-3 py-2">담당 계정</th>
              <th className="px-3 py-2 text-right tabular-nums">오퍼 (위너)</th>
              <th className="px-3 py-2 text-right tabular-nums">점수</th>
              <th className="px-3 py-2">상태</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sellers.map((s) => {
              const [cls, label] = STATUS_BADGE[s.status] ?? ["bg-gray-100 text-gray-500", "반려"];
              return (
                <tr key={s.id}>
                  <td className="px-3 py-2 text-gray-500">{s.id}</td>
                  <td className="px-3 py-2">
                    <Link href={`/admin/sellers/${s.id}`} className="font-bold text-brand-700 hover:underline">
                      {s.name}
                    </Link>
                    <span className="block text-xs text-gray-400">{s.seller_type}</span>
                  </td>
                  <td className="px-3 py-2 text-xs">{`${s.business_no} · ${s.ceo_name}`}</td>
                  <td className="px-3 py-2 text-xs text-gray-600">{s.accounts ?? "-"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{`${s.offers} (${s.winning})`}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    <b>{s.score}</b>
                    {s.warnings > 0 && <span className="block text-xs text-[#7a5b12]">30일 경고 {s.warnings}</span>}
                  </td>
                  <td className="px-3 py-2">
                    <span className={`badge ${cls}`}>{label}</span>
                    {s.status === "PENDING" && (
                      <div className="mt-1 flex gap-1">
                        <form action={approveSellerAction.bind(null, s.id)}>
                          <button className="btn-primary h-7 px-2 text-xs">승인</button>
                        </form>
                        <form action={rejectSellerAction.bind(null, s.id)}>
                          <button className="btn-outline h-7 px-2 text-xs">반려</button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
