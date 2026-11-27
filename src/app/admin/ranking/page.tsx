import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { rankingTop, rankingWeights } from "@/lib/ranking";
import { recomputeRankingAction, saveRankingAction } from "@/app/actions/admin-ops";

export const metadata = { title: "랭킹 가중치 - YangPang 관리자" };

/** 양팡 랭킹 가중치 조정 (Java admin/ranking.html) */
export default async function AdminRankingPage() {
  await requireAdmin();
  const [weights, top] = await Promise.all([rankingWeights(), rankingTop(20)]);
  const total = weights.reduce((s, w) => s + w.weight, 0);
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">양팡 랭킹 가중치</h1>
        <div className="flex gap-2">
          <a href="/ranking" target="_blank" className="btn-outline bg-white">고객 화면 ›</a>
          <form action={recomputeRankingAction}><button className="btn-outline bg-white">지금 다시 계산</button></form>
        </div>
      </div>
      <p className="mb-4 text-xs text-gray-500">
        각 지표를 판매 중인 상품 전체에서 백분위(0~100)로 바꾼 뒤 가중치만큼 더해 점수를 냅니다.
        가중치는 비율로만 쓰이므로 합계가 100이 아니어도 됩니다. 10분마다 자동으로 다시 계산되고, 저장하면 바로 반영돼요.
        &quot;양팡 랭킹순&quot; 정렬과 검색 결과(관련도가 같을 때)에 쓰입니다.
      </p>

      <form action={saveRankingAction} className="mb-6 card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {weights.map((w) => (
            <label key={w.factor} className="block rounded border border-gray-100 p-3">
              <span className="flex items-center justify-between">
                <b>{w.label}</b>
                <span className="text-xs text-gray-400">{total > 0 ? Math.round((100 * w.weight) / total) + "%" : "-"}</span>
              </span>
              <input type="number" min={0} max={100} name={"w_" + w.factor} defaultValue={w.weight} className="input mt-2" />
              <span className="mt-1 block text-xs text-gray-500">{w.description}</span>
            </label>
          ))}
        </div>
        <button className="btn-primary mt-4">저장하고 다시 계산</button>
      </form>

      <div className="card overflow-x-auto">
        <p className="border-b border-gray-100 px-5 py-3.5 font-bold">현재 상위 20개 <span className="font-normal text-gray-400">(지표별 백분위)</span></p>
        <table className="w-full min-w-[900px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">순위</th><th className="px-3 py-2">상품</th><th className="px-3 py-2 text-right tabular-nums">점수</th>
              {weights.map((w) => (
                <th key={w.factor} className="px-2 py-2 text-right">{w.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {top.map((t, i) => (
              <tr key={t.productId}>
                <td className="px-3 py-2 font-bold">{i + 1}</td>
                <td className="max-w-xs px-3 py-2"><Link href={`/products/${t.productId}`} target="_blank" className="line-clamp-1 hover:underline">{t.name}</Link></td>
                <td className="px-3 py-2 text-right font-bold tabular-nums">{t.score.toFixed(1)}</td>
                {weights.map((w) => {
                  const v = t.factors[w.factor] ?? 0;
                  return (
                    <td key={w.factor} className={`px-2 py-2 text-right text-xs ${v >= 80 ? "font-bold text-brand-700" : v < 30 ? "text-gray-400" : ""}`}>{Math.round(v)}</td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
