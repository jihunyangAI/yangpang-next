import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { settlementEstimate, settlementList } from "@/lib/settlement";
import { policies } from "@/lib/policy";
import { num } from "@/lib/format";
import { md } from "@/lib/seller/format";

export const metadata = { title: "정산 - YangPang 셀러센터" };

/** 주 단위 정산 목록과 이번 주 예상 (모의) */
export default async function SellerSettlementsPage() {
  const { seller } = await sellerCenter();
  const [rows, estimate, pol] = await Promise.all([settlementList(seller.id, 26), settlementEstimate(seller.id), policies()]);
  return (
    <main>
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">정산</h1>
      <p className="mb-4 text-xs text-gray-500">
        주(월~일) 단위로 <b>구매확정된 상품</b>을 정산해요. 지급액 = 판매금액(단가 × 수량) − 수수료 <b>{pol.SELLER_COMMISSION_PERCENT + "%"}</b>(판매자양팡 물류 대행 상품은{" "}
        <span>{"+" + pol.FULFILLMENT_FEE_PERCENT + "%"}</span>) − 그 주 광고비. 고객 쿠폰·캐시·정기배송 할인은 양팡이 부담해요. 주가 끝나고 <span>{pol.SETTLEMENT_PAY_AFTER_DAYS}</span>일 뒤(다음 주 월요일 + 7일) 지급돼요. 연구용 모의 정산이라 실제로 돈이 오가지 않아요.
      </p>

      {seller.sellerType === "DIRECT" && <p className="mb-4 rounded-lg bg-gold/10 p-3 text-xs text-[#7a5b12]">양팡 직매입 판매자는 정산 대상이 아니에요.</p>}

      <section className="mb-5 card p-4">
        <p className="font-bold">
          이번 주 예상 <span className="text-xs font-normal text-gray-400">(지금까지 구매확정된 상품 · 이번 주 광고비)</span>
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-center text-xs md:grid-cols-5">
          <div className="rounded-lg bg-gray-50 p-2">
            <dt className="text-gray-500">구매확정 상품</dt>
            <dd className="mt-0.5 text-base font-bold">{estimate.itemCount}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-2">
            <dt className="text-gray-500">판매금액</dt>
            <dd className="mt-0.5 text-base font-bold">{num(estimate.salesAmount)}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-2">
            <dt className="text-gray-500">수수료</dt>
            <dd className="mt-0.5 text-base font-bold text-brand-600">{"-" + num(estimate.commission)}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-2">
            <dt className="text-gray-500">광고비</dt>
            <dd className="mt-0.5 text-base font-bold text-brand-600">{"-" + num(estimate.adCost)}</dd>
          </div>
          <div className="rounded bg-sea-50 p-2">
            <dt className="text-sea-600">예상 지급액</dt>
            <dd className="mt-0.5 text-base font-extrabold text-sea-600">{num(estimate.payout) + "원"}</dd>
          </div>
        </dl>
      </section>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">정산 기간</th>
              <th className="px-3 py-2 text-right tabular-nums">상품</th>
              <th className="px-3 py-2 text-right tabular-nums">판매금액</th>
              <th className="px-3 py-2 text-right tabular-nums">수수료</th>
              <th className="px-3 py-2 text-right tabular-nums">광고비</th>
              <th className="px-3 py-2 text-right tabular-nums">지급액</th>
              <th className="px-3 py-2">지급</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-gray-400">
                  아직 정산 내역이 없어요
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50">
                <td className="px-3 py-2">
                  <Link href={`/seller/settlements/${r.id}`} className="font-medium text-sea-600 hover:underline">
                    {md(r.periodStart) + " ~ " + md(r.lastDay)}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.itemCount}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(r.salesAmount)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-brand-600">{"-" + num(r.commission)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-brand-600">{"-" + num(r.adCost)}</td>
                <td className={`px-3 py-2 text-right font-bold ${r.payout < 0 ? "text-brand-600" : ""}`}>{num(r.payout) + "원"}</td>
                <td className="px-3 py-2">
                  <span className={`badge ${r.paid ? "bg-fresh/10 text-fresh" : "bg-gray-100 text-gray-600"}`}>{r.paid ? "지급 완료" : "지급 예정"}</span>{" "}
                  <span className="text-gray-400">{md(r.payDate)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
