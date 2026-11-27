import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminOrders, orderTitle } from "@/lib/admin/orders";
import { STATUS_FILTERS } from "@/lib/my-orders";
import { step, statusLabel } from "@/lib/order-status";
import { fmtDateTime } from "@/lib/kst";
import { num } from "@/lib/format";
import { Pager, qs } from "@/components/admin/Pager";

export const metadata = { title: "주문 관리 - YangPang 관리자" };

/** 관리자 주문 목록·검색 (Java admin/orders.html) */
export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUS_FILTERS.some(([k]) => k === sp.status) ? (sp.status as string) : "ALL";
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await adminOrders(status, q.trim(), page - 1);
  return (
    <main>
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight">
        주문 관리 <span className="text-base font-normal text-gray-500">{r.total}건</span>
      </h1>
      <form action="/admin/orders" method="get" className="mb-4 flex flex-wrap gap-2">
        <select name="status" defaultValue={status} className="input w-auto bg-white">
          {STATUS_FILTERS.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={q} placeholder="주문번호·받는 분" className="input max-w-xs bg-white" />
        <button className="btn-outline">검색</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-4 py-2">주문번호</th>
              <th className="px-4 py-2">주문일시</th>
              <th className="px-4 py-2">상품</th>
              <th className="px-4 py-2">받는 분</th>
              <th className="px-4 py-2 text-right tabular-nums">결제금액</th>
              <th className="px-4 py-2">상태</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {r.orders.map((o) => {
              const s = step(o.status);
              return (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2">
                    <Link href={`/admin/orders/${o.order_no}`} className="font-mono text-brand-700 hover:underline">
                      {o.order_no}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-gray-600">{fmtDateTime(o.ordered_at)}</td>
                  <td className="max-w-xs truncate px-4 py-2">{orderTitle(o.items)}</td>
                  <td className="px-4 py-2">{o.recipient}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{num(o.paid_amount)}원</td>
                  <td className="px-4 py-2">
                    <span className={`badge ${s < 0 ? "bg-gray-100 text-gray-500" : s === 0 ? "bg-gold/15 text-[#7a5b12]" : "bg-sea-50 text-sea-700"}`}>
                      {statusLabel(o.status)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager totalPages={r.totalPages} page={page} href={(n) => qs("/admin/orders", { status, q, page: n })} />
    </main>
  );
}
