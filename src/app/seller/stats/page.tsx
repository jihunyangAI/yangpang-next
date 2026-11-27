import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { sellerSalesStats } from "@/lib/seller/queries";
import { dowText } from "@/lib/kst";
import { num } from "@/lib/format";
import { md } from "@/lib/seller/format";

export const metadata = { title: "판매 통계 - YangPang 셀러센터" };

/** 판매 통계: 기간 합계 · 일별 막대 · 많이 팔린 상품 · 일별 표 */
export default async function SellerStatsPage({ searchParams }: PageProps<"/seller/stats">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const asked = Number(sp.days);
  const days = asked === 7 || asked === 90 ? asked : 30;
  const { daily, totals, top, maxSales } = await sellerSalesStats(seller.id, days);
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">판매 통계</h1>
          <p className="text-xs text-gray-500">결제 시각 기준 · 판매금액은 단가 × 수량(쿠폰 등 양팡 부담 할인 전)</p>
        </div>
        <nav className="flex gap-1 text-xs">
          {[7, 30, 90].map((d) => (
            <Link key={d} href={`/seller/stats?days=${d}`} className={`rounded-full px-3 py-1.5 ${days === d ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
              {"최근 " + d + "일"}
            </Link>
          ))}
        </nav>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card p-4">
          <dt className="text-xs text-gray-500">판매금액</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums">{num(totals.sales) + "원"}</dd>
        </div>
        <div className="card p-4">
          <dt className="text-xs text-gray-500">주문 · 수량</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums">{totals.orders + "건 · " + totals.quantity + "개"}</dd>
        </div>
        <div className="card p-4">
          <dt className="text-xs text-gray-500">취소 · 반품 (상품 줄)</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums">{totals.canceled + " · " + totals.returned}</dd>
          <dd className="text-xs text-gray-400">{"판매자 귀책 반품·교환 " + totals.faultClaims + "건 / 배송완료 " + totals.delivered}</dd>
        </div>
        <div className="card p-4">
          <dt className="text-xs text-gray-500">광고비 → 광고 매출</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums">{num(totals.adCost) + "원"}</dd>
          <dd className="text-xs text-gray-400">{num(totals.adSales) + "원 · 수익률 " + num(Math.round(totals.roas)) + "%"}</dd>
        </div>
      </dl>

      <section className="mt-5 card p-4">
        <h2 className="mb-3 font-bold">일별 판매금액</h2>
        <div className="flex h-40 items-end gap-px" role="img" aria-label={`최근 ${days}일 일별 판매금액 막대`}>
          {daily.map((d) => (
            <div
              key={d.day}
              className="group relative flex-1 rounded-t bg-sea-500 hover:bg-sea-700"
              style={{ height: Math.floor((d.sales * 100) / maxSales) + "%", minHeight: "1px" }}
              title={`${md(d.day)} · ${num(d.sales)}원 · ${d.orders}건`}
            ></div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-gray-400">
          <span>{md(daily[0].day)}</span>
          <span>{md(daily[daily.length - 1].day)}</span>
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">많이 팔린 상품</h2>
          {top.length === 0 && <p className="px-4 py-8 text-center text-xs text-gray-400">이 기간에 팔린 상품이 없어요</p>}
          <ol className="divide-y divide-gray-100 text-xs">
            {top.map((t, i) => (
              <li key={t.productId} className="flex items-center justify-between gap-2 px-4 py-2">
                <span className="min-w-0 truncate">
                  <b className="mr-1 text-sea-600">{i + 1}</b>
                  <Link href={`/products/${t.productId}`} className="hover:underline">
                    {t.name}
                  </Link>
                </span>
                <span className="shrink-0">{t.quantity + "개 · " + num(t.sales) + "원"}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card">
          <h2 className="border-b border-gray-100 px-5 py-3.5 font-bold">일별 표</h2>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-3 py-1.5">날짜</th>
                  <th className="px-3 py-1.5 text-right tabular-nums">주문</th>
                  <th className="px-3 py-1.5 text-right tabular-nums">수량</th>
                  <th className="px-3 py-1.5 text-right tabular-nums">판매금액</th>
                  <th className="px-3 py-1.5 text-right tabular-nums">취소·반품</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...daily].reverse().map((d) => (
                  <tr key={d.day}>
                    <td className="px-3 py-1.5">{`${md(d.day)} (${dowText(d.day)})`}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{d.orders}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{d.quantity}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{num(d.sales)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{d.canceled + " · " + d.returned}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
