import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { adminOrderDetail } from "@/lib/admin/orders";
import { methodLabel, statusLabel } from "@/lib/order-status";
import { fmtDateTime, fmtDay } from "@/lib/kst";
import { num } from "@/lib/format";
import { REGION_LABEL, DELIVERY_LABEL, type DeliveryType, type Region } from "@/lib/delivery";
import { ENTRANCE_LABEL } from "@/lib/checkout";
import { confirmDepositAction } from "@/app/actions/admin1";

export const metadata = { title: "주문 상세 - YangPang 관리자" };

/** 관리자 주문 상세 (Java admin/order-detail.html) */
export default async function AdminOrderDetailPage({ params }: PageProps<"/admin/orders/[orderNo]">) {
  await requireAdmin();
  const { orderNo } = await params;
  const d = await adminOrderDetail(decodeURIComponent(orderNo));
  if (!d) notFound();
  const { order: o, payment, events } = d;
  return (
    <main className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">
          주문 <span className="font-mono">{o.order_no}</span>
          <span className="badge ml-2 bg-sea-50 align-middle text-sea-700">{statusLabel(o.status)}</span>
        </h1>
        {o.status === "PENDING_PAYMENT" && payment != null && payment.status === "PENDING" && (
          <form action={confirmDepositAction.bind(null, o.order_no)}>
            <button className="btn-primary">입금 확인 (모의)</button>
          </form>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <p className="mb-2 font-bold">주문 정보</p>
          <p>
            회원 #<span>{o.member_id}</span> · <span>{fmtDateTime(o.ordered_at)}</span>
          </p>
          <p>{`${o.recipient} · ${o.recipient_phone}`}</p>
          <p className="text-gray-600">{`(${o.zipcode}) ${o.address1} ${o.address2 ?? ""} [${REGION_LABEL[o.region as Region] ?? o.region}]`}</p>
          <p className="text-xs text-gray-500">
            {(ENTRANCE_LABEL[o.entrance_type] ?? o.entrance_type) + (o.entrance_note != null ? " " + o.entrance_note : "") + (o.request_note != null ? " · " + o.request_note : "")}
          </p>
        </div>
        <div className="card p-5">
          <p className="mb-2 font-bold">결제 (모의)</p>
          <p>
            상품 <span>{num(o.total_product_amount)}</span>원 + 배송비 <span>{num(o.shipping_fee)}</span>원 = <b>{num(o.paid_amount)}원</b>
          </p>
          {payment != null && (
            <p className="text-gray-600">{`${methodLabel(payment.method)} · ${payment.status}${payment.virtual_account != null ? " · " + payment.virtual_account : ""}`}</p>
          )}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead className="bg-gray-50 text-xs text-gray-500">
            <tr>
              <th className="px-4 py-2">상품</th>
              <th className="px-4 py-2">배송</th>
              <th className="px-4 py-2 text-right tabular-nums">단가 x 수량</th>
              <th className="px-4 py-2 text-right tabular-nums">금액</th>
              <th className="px-4 py-2">도착 예정</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {o.items.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-2">
                  <span>{i.product_name}</span>
                  {i.option_text != null && <span className="block text-xs text-gray-500">{i.option_text}</span>}
                </td>
                <td className="px-4 py-2">{DELIVERY_LABEL[i.delivery_type as DeliveryType] ?? i.delivery_type}</td>
                <td className="px-4 py-2 text-right tabular-nums">{`${num(i.unit_price)} x ${i.quantity}`}</td>
                <td className="px-4 py-2 text-right tabular-nums">{num(i.line_amount)}원</td>
                <td className="px-4 py-2">{fmtDay(i.promised_date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-5">
        <p className="mb-2 font-bold">처리 이력</p>
        <ul className="space-y-1 text-xs text-gray-600">
          {events.map((e) => (
            <li key={e.id}>
              <span className="text-gray-400">{fmtDateTime(e.created_at)}</span> <span>{e.from_status != null ? statusLabel(e.from_status) + " → " : ""}</span>
              <b>{statusLabel(e.to_status)}</b> <span className="text-gray-400">[{e.actor}]</span> {e.note != null && <span>{e.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
