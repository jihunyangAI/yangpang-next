/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { num } from "@/lib/format";
import { fmtDateTime, fmtDay } from "@/lib/kst";
import { CopyButton } from "@/components/client/CopyButton";

export const metadata = { title: "주문 완료 - YangPang" };

export default async function OrderCompletePage({ params }: PageProps<"/orders/[orderNo]/complete">) {
  const me = await requireMe();
  const { orderNo } = await params;
  const o = (await sql`select * from orders where order_no = ${orderNo} and member_id = ${me.id}`)[0];
  if (!o) notFound();
  const [items, payment, gift] = await Promise.all([
    sql`select * from order_item where order_id = ${o.id} order by id`,
    sql`select * from mock_payment where order_id = ${o.id} order by id desc limit 1`.then((r) => r[0]),
    sql`select * from gift where order_id = ${o.id}`.then((r) => r[0]),
  ]);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const base = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const giftUrl = gift ? `${base}/gift/${gift.token}` : null;

  return (
    <main className="flex-1 py-10">
      <div className="mx-auto w-full max-w-xl px-4 text-sm">
        <div className="card p-6 text-center">
          {o.status === "PENDING_PAYMENT" ? (
            <>
              <p className="text-4xl">🏦</p>
              <h1 className="mt-3 text-xl font-extrabold tracking-tight">입금을 기다리고 있어요</h1>
              {payment?.virtual_account && (
                <p className="mt-2 text-gray-500">
                  <b className="text-gray-900">{payment.virtual_account}</b>
                  <br />
                  입금 기한: <span>{fmtDateTime(payment.deposit_deadline)}</span>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-4xl">🎉</p>
              <h1 className="mt-3 text-xl font-extrabold tracking-tight">주문이 완료되었어요</h1>
              {!o.gift_waiting ? (
                <p className="mt-2 font-semibold text-arrival">{fmtDay(items[0]?.promised_date)} 도착 예정</p>
              ) : (
                <p className="mt-2 font-semibold text-rose-700">🎁 {o.recipient}님께 선물 링크를 보냈어요 (모의 문자)</p>
              )}
            </>
          )}

          <dl className="mt-6 space-y-2 rounded-md bg-gray-50 p-4 text-left">
            <div className="flex justify-between"><dt className="text-gray-500">주문번호</dt><dd className="font-mono">{o.order_no}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">받는 분</dt><dd>{o.recipient}</dd></div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-gray-500">배송지</dt>
              <dd className="text-right">{o.address1} {o.address2 ?? ""}</dd>
            </div>
            {giftUrl && (
              <div className="border-t border-gray-200 pt-2">
                <p className="text-xs text-gray-500">받는 분이 이 링크에서 배송지를 입력하면 출고돼요. 5일 안에 입력하지 않으면 자동 취소·환불돼요.</p>
                <div className="mt-2 flex gap-2">
                  <input readOnly value={giftUrl} className="input h-9 min-w-0 flex-1 bg-white font-mono text-xs" aria-label="선물 링크" />
                  <CopyButton text={giftUrl} className="btn-outline h-9 shrink-0 bg-white px-3 text-xs" />
                </div>
              </div>
            )}
            <div className="flex justify-between"><dt className="text-gray-500">결제금액</dt><dd className="price text-brand-600">{num(o.paid_amount)}원</dd></div>
          </dl>

          <ul className="mt-4 divide-y divide-gray-100 text-left">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2">
                <img src={i.image_url} alt="" className="h-12 w-12 rounded object-cover" />
                <span className="line-clamp-1 flex-1">{i.product_name}</span>
                <span className="text-gray-500">{i.quantity}개</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex gap-2">
            <Link href={`/my/orders/${o.order_no}`} className="btn-outline h-11 flex-1">주문 상세 보기</Link>
            <Link href="/" className="btn-primary h-11 flex-1">쇼핑 계속하기</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
