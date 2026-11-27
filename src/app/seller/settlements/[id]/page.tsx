import Link from "next/link";
import { notFound } from "next/navigation";
import { sellerCenter } from "@/lib/seller/seller";
import { settlementOne } from "@/lib/settlement";
import { settlementItems } from "@/lib/seller/queries";
import { fmtDateTime } from "@/lib/kst";
import { num } from "@/lib/format";
import { md } from "@/lib/seller/format";

export const metadata = { title: "정산 상세 - YangPang 셀러센터" };

/** 한 주 정산 상세: 정산된 상품 줄 */
export default async function SellerSettlementPage({ params }: PageProps<"/seller/settlements/[id]">) {
  const { seller } = await sellerCenter();
  const id = Number((await params).id);
  const r = Number.isSafeInteger(id) ? await settlementOne(seller.id, id) : null;
  if (!r) notFound();
  const items = await settlementItems(r.id);
  return (
    <main>
      <Link href="/seller/settlements" className="text-xs text-gray-500 hover:underline">
        ‹ 정산 목록
      </Link>
      <h1 className="mb-3 mt-1 text-2xl font-extrabold tracking-tight">{r.periodStart.replaceAll("-", ".") + " ~ " + md(r.lastDay) + " 정산"}</h1>
      <dl className="mb-4 grid grid-cols-2 gap-2 card p-4 text-center text-xs md:grid-cols-6">
        <div>
          <dt className="text-gray-500">상품</dt>
          <dd className="font-bold">{r.itemCount}</dd>
        </div>
        <div>
          <dt className="text-gray-500">판매금액</dt>
          <dd className="font-bold">{num(r.salesAmount)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">수수료</dt>
          <dd className="font-bold text-brand-600">{"-" + num(r.commission)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">광고비</dt>
          <dd className="font-bold text-brand-600">{"-" + num(r.adCost)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">지급액</dt>
          <dd className="font-extrabold text-sea-600">{num(r.payout) + "원"}</dd>
        </div>
        <div>
          <dt className="text-gray-500">지급</dt>
          <dd className="font-bold">{(r.paid ? "완료 " : "예정 ") + md(r.payDate)}</dd>
        </div>
      </dl>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">구매확정</th>
              <th className="px-3 py-2">주문번호</th>
              <th className="px-3 py-2">상품</th>
              <th className="px-3 py-2 text-right tabular-nums">단가 × 수량</th>
              <th className="px-3 py-2 text-right tabular-nums">판매금액</th>
              <th className="px-3 py-2 text-right tabular-nums">수수료</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-gray-400">
                  이 주는 광고비만 있어요
                </td>
              </tr>
            )}
            {items.map((i, n) => (
              <tr key={n}>
                <td className="px-3 py-2">{fmtDateTime(i.confirmedAt)}</td>
                <td className="px-3 py-2 font-mono">{i.orderNo}</td>
                <td className="px-3 py-2">
                  <span>{i.productName}</span>
                  {i.optionText != null && <span className="text-gray-400">{" · " + i.optionText}</span>}
                  {i.deliveryType === "FULFILLMENT" && <span className="badge ml-1 bg-gray-100 text-gray-500">물류 대행 +5%</span>}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{num(i.unitPrice) + " × " + i.quantity}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(i.amount)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-brand-600">{"-" + num(i.commission)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
