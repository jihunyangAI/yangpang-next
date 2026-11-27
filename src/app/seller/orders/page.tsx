import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { sellerOrders } from "@/lib/seller/queries";
import { CARRIERS } from "@/lib/seller/orders";
import { confirmOrdersAction, shipOrderAction } from "@/app/actions/seller";
import { fmtDateTime } from "@/lib/kst";
import { num } from "@/lib/format";

export const metadata = { title: "주문 처리 - YangPang 셀러센터" };

const TABS: [string, string][] = [
  ["PAID", "발주 확인 대기"],
  ["PREPARING", "송장 등록 대기"],
  ["SHIPPED", "출고완료"],
  ["ALL", "전체"],
];

/** 판매자 주문 처리: 발주 확인 → 송장 등록 */
export default async function SellerOrdersPage({ searchParams }: PageProps<"/seller/orders">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status !== "" ? sp.status : "PAID";
  const orders = await sellerOrders(seller.id, status === "ALL" ? null : status);
  return (
    <main>
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">주문 처리</h1>
      <p className="mb-4 text-xs text-gray-500">
        결제완료 → <b>발주 확인</b> → 상품준비중 → <b>송장 등록</b> → 출고완료. 정해진 시간 안에 처리하지 않으면 시뮬레이터(가상 판매자)가 대신 처리합니다.
      </p>
      <nav className="mb-4 flex flex-wrap gap-1">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/seller/orders?status=${k}`} className={`rounded-full px-3 py-1.5 ${status === k ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            {label}
          </Link>
        ))}
      </nav>

      <form action={confirmOrdersAction} id="confirm-form"></form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              {status === "PAID" && <th className="w-8 px-3 py-2"></th>}
              <th className="px-3 py-2">주문</th>
              <th className="px-3 py-2">상품</th>
              <th className="px-3 py-2 text-right tabular-nums">금액</th>
              <th className="px-3 py-2">받는 분</th>
              <th className="px-3 py-2">상태 / 처리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {orders.map((o) => (
              <tr key={o.id}>
                {status === "PAID" && (
                  <td className="px-3 py-2">
                    <input type="checkbox" name="ids" value={o.id} form="confirm-form" disabled={o.status !== "PAID"} defaultChecked />
                  </td>
                )}
                <td className="px-3 py-2">
                  <span className="font-mono text-xs">{o.orderNo}</span>
                  <span className="block text-xs text-gray-400">{fmtDateTime(o.orderedAt)}</span>
                </td>
                <td className="max-w-xs px-3 py-2">
                  <span className="line-clamp-1">{o.productName}</span>
                  <span className="text-xs text-gray-400">{(o.optionText ?? "") + " x" + o.quantity}</span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{num(o.amount) + "원"}</td>
                <td className="px-3 py-2 text-xs">
                  <span>{o.receiver}</span>
                  <span className="block text-gray-400">{o.address}</span>
                </td>
                <td className="px-3 py-2">
                  <span className="badge bg-gray-100 text-gray-600">{o.statusLabel}</span>
                  {o.trackingNo != null && <span className="block text-xs text-gray-500">{o.carrier + " " + o.trackingNo}</span>}
                  {o.status === "PREPARING" && (
                    <form action={shipOrderAction.bind(null, o.id)} className="mt-1 flex gap-1">
                      <select name="carrier" className="input h-8 w-32 py-0 text-sm">
                        {CARRIERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input name="trackingNo" required placeholder="송장번호 (숫자 10~14자리)" className="input h-8 w-44" inputMode="numeric" />
                      <button className="btn-outline h-8 px-3">등록</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p className="p-8 text-center text-gray-400">해당하는 주문이 없어요</p>}
      </div>
      {status === "PAID" && orders.length > 0 && (
        <button form="confirm-form" className="btn-primary mt-4 bg-sea-600 hover:bg-sea-700">
          선택한 주문 발주 확인
        </button>
      )}
    </main>
  );
}
