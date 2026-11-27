import { notFound, redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { methodLabel, PAYMENT_METHODS } from "@/lib/order-status";
import { num } from "@/lib/format";
import { payAction } from "@/app/actions/checkout";

export const metadata = { title: "모의 결제 - YangPang" };

/** 연구용 모의 결제 (실제 결제 없음, 결과를 고른다) */
export default async function MockPayPage({ params, searchParams }: PageProps<"/checkout/pay/[orderNo]">) {
  const me = await requireMe();
  const { orderNo } = await params;
  const m = (await searchParams).method;
  const method = PAYMENT_METHODS.some(([k]) => k === m) ? (m as string) : "YANGPAY";
  const o = (await sql`select id, order_no, status, paid_amount from orders where order_no = ${orderNo} and member_id = ${me.id}`)[0];
  if (!o) notFound();
  if (o.status !== "PENDING_PAYMENT") redirect(`/orders/${orderNo}/complete`);
  const items = await sql`select product_name from order_item where order_id = ${o.id} order by id`;
  const title = items.length === 1 ? items[0].product_name : `${items[0].product_name} 외 ${items.length - 1}건`;
  return (
    <main className="flex-1 py-10">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="rounded-lg border-2 border-dashed border-brand-500 bg-white p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Mock Payment</p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight">연구용 모의 결제</h1>
          <p className="mt-2 text-sm text-gray-500">실제 결제는 일어나지 않습니다. 결과를 골라 주세요.</p>
          <dl className="mt-6 space-y-2 rounded-md bg-gray-50 p-4 text-left text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">주문번호</dt><dd className="font-mono">{o.order_no}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">주문상품</dt><dd className="ml-4 truncate">{title}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">결제수단</dt><dd>{methodLabel(method)}</dd></div>
            <div className="flex justify-between border-t border-gray-200 pt-2">
              <dt className="font-bold">결제금액</dt>
              <dd className="text-lg font-extrabold text-brand-700">{num(o.paid_amount)}원</dd>
            </div>
          </dl>
          <form action={payAction.bind(null, orderNo)} className="mt-6 space-y-2">
            <input type="hidden" name="method" value={method} />
            <button type="submit" name="result" value="APPROVED" className="btn-primary h-12 w-full text-base">✓ 결제 성공</button>
            {method === "BANK" && (
              <button type="submit" name="result" value="PENDING" className="btn-outline h-12 w-full text-base">가상계좌 발급 (입금 대기)</button>
            )}
            <button type="submit" name="result" value="FAILED" className="btn-outline h-12 w-full text-base text-sale">✕ 결제 실패</button>
          </form>
          <p className="mt-4 text-xs text-gray-400">결제 실패를 고르면 차감했던 재고를 되돌리고 주문서로 돌아갑니다.</p>
        </div>
      </div>
    </main>
  );
}
