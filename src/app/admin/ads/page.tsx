import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adReport } from "@/lib/admin/ops";
import { num } from "@/lib/format";

export const metadata = { title: "검색 광고 - YangPang 관리자" };

const mmdd = (d: string) => d.slice(5).replace("-", ".");

/** 검색 광고 현황 (Java AdminReportController.ads, admin/ads.html) */
export default async function AdminAdsPage({ searchParams }: PageProps<"/admin/ads">) {
  await requireAdmin();
  const sp = await searchParams;
  const r = await adReport(Number(sp.days) || 14);
  const { total, daily } = r;
  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">검색 광고 현황</h1>
          <p className="text-xs text-gray-500">판매자 키워드 CPC 광고 (모의 과금). 광고비는 판매자 정산에서 차감돼요.</p>
        </div>
        <nav className="flex gap-1 text-xs">
          {[7, 14, 30].map((x) => (
            <Link key={x} href={`/admin/ads?days=${x}`} className={`rounded-full px-3 py-1.5 ${r.days === x ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
              {`최근 ${x}일`}
            </Link>
          ))}
        </nav>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <div className="card p-4"><dt className="text-xs text-gray-500">노출</dt><dd className="text-xl font-extrabold">{num(total.impressions)}</dd></div>
        <div className="card p-4">
          <dt className="text-xs text-gray-500">클릭 (클릭률)</dt><dd className="text-xl font-extrabold">{num(total.clicks)}</dd>
          <dd className="text-xs text-gray-400">{total.ctr.toFixed(2) + "%"}</dd>
        </div>
        <div className="card p-4"><dt className="text-xs text-gray-500">광고 매출 (양팡)</dt><dd className="text-xl font-extrabold text-brand-700">{num(total.cost) + "원"}</dd></div>
        <div className="card p-4"><dt className="text-xs text-gray-500">전환 주문</dt><dd className="text-xl font-extrabold">{total.conversions}</dd></div>
        <div className="card p-4"><dt className="text-xs text-gray-500">광고주 판매(전환)</dt><dd className="text-xl font-extrabold">{num(total.sales) + "원"}</dd></div>
      </dl>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">일별 광고비</h2>
        <div className="flex h-32 items-end gap-1" role="img" aria-label="일별 광고비 막대">
          {daily.map((d) => (
            <div
              key={d.day}
              className="flex-1 rounded-t bg-brand-500"
              style={{ height: `${Math.floor((d.cost * 100) / r.maxCost)}%`, minHeight: "1px" }}
              title={`${mmdd(d.day)} · ${num(d.cost)}원 · 클릭 ${d.clicks}`}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-gray-400">
          <span>{daily.length > 0 ? mmdd(daily[0].day) : ""}</span>
          <span>{daily.length > 0 ? mmdd(daily[daily.length - 1].day) : ""}</span>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <section className="card overflow-x-auto">
          <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">광고비 많은 캠페인</h2>
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-3 py-2">판매자 · 상품</th><th className="px-3 py-2 text-right tabular-nums">노출</th>
                <th className="px-3 py-2 text-right tabular-nums">클릭</th><th className="px-3 py-2 text-right tabular-nums">광고비</th><th className="px-3 py-2 text-right tabular-nums">전환</th>
                <th className="px-3 py-2 text-right tabular-nums">수익률</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {r.campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2">
                    <b>{c.seller}</b>
                    {c.status !== "ACTIVE" && <span className="badge ml-1 bg-gray-100 text-gray-500">멈춤</span>}
                    <Link href={`/products/${c.productId}`} className="block truncate text-gray-500 hover:underline">{c.product}</Link>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(c.impressions)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(c.clicks)}</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums">{num(c.cost)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.conversions}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(c.roas) + "%"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">키워드</h2>
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-3 py-2">키워드</th><th className="px-3 py-2 text-right tabular-nums">광고주</th>
                <th className="px-3 py-2 text-right tabular-nums">최고 입찰</th><th className="px-3 py-2 text-right tabular-nums">광고비</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {r.keywords.map((k) => (
                <tr key={k.keyword}>
                  <td className="px-3 py-2"><Link href={`/search?q=${encodeURIComponent(k.keyword)}`} className="hover:underline">{k.keyword}</Link></td>
                  <td className="px-3 py-2 text-right tabular-nums">{k.advertisers}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(k.maxBid)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(k.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}
