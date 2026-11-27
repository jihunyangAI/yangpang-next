/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { awaitingSeller, myClaimDetail, withdrawable } from "@/lib/my-claims";
import { CLAIM_STATUS_LABEL, CLAIM_TYPE_LABEL, PICKUP_LABEL, reasonLabel } from "@/lib/claims";
const REFUND_METHOD_LABEL: Record<string, string> = { ORIGINAL: "원결제수단 (모의)", CASH: "양팡캐시" };
import { num } from "@/lib/format";
import { fmtDateTime } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { withdrawClaimAction } from "@/app/actions/claims";

export const metadata = { title: "신청 상세 - YangPang" };

const FLOW = ["REQUESTED", "PICKING_UP", "PICKED_UP", "COMPLETED"];
const FLOW_LABEL = ["접수", "회수중", "회수완료·검수", "완료"];

/** 취소·반품·교환 상세 */
export default async function ClaimDetailPage({ params }: PageProps<"/my/claims/[claimNo]">) {
  const me = await requireMe();
  const { claimNo } = await params;
  const d = await myClaimDetail(me.id, claimNo);
  if (!d) notFound();
  const c = d.claim;
  const cur = FLOW.indexOf(c.status);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="claims" />
        <section className="min-w-0 max-w-2xl flex-1 space-y-4 text-sm">
          <div>
            <h1 className="text-xl font-bold">{CLAIM_TYPE_LABEL[c.claim_type] + " 상세"}</h1>
            <p className="mt-1 text-gray-500">
              신청번호 <span className="font-mono">{c.claim_no}</span> · <span>{fmtDateTime(c.requested_at)}</span> · 주문{" "}
              <Link href={`/my/orders/${d.orderNo}`} className="font-mono text-brand-700 underline">{d.orderNo}</Link>
            </p>
          </div>

          <div className="rounded-lg border border-gray-200 p-5">
            <p className={`text-lg font-bold ${c.status === "COMPLETED" ? "text-gray-900" : "text-arrival"}`}>{CLAIM_STATUS_LABEL[c.status]}</p>
            {c.claim_type !== "CANCEL" && c.status !== "WITHDRAWN" && c.status !== "REJECTED" && (
              <ol className="mt-4 grid grid-cols-4 gap-1 text-center text-xs">
                {FLOW_LABEL.map((s, idx) => (
                  <li key={s}>
                    <div className={`h-1.5 rounded-full ${cur >= idx ? "bg-brand-600" : "bg-gray-200"}`}></div>
                    <p className={`mt-1.5 ${cur >= idx ? "font-semibold" : "text-gray-400"}`}>{s}</p>
                  </li>
                ))}
              </ol>
            )}
            {c.status === "REJECTED" && (
              <div className="mt-3 rounded-2xl bg-brand-50 p-4 text-brand-800">
                <p className="font-bold">판매자가 검수 후 신청을 거절했어요</p>
                <p className="mt-1">{"사유: " + (c.reject_reason ?? "")}</p>
                <p className="mt-1 text-xs">회수한 상품은 다시 보내드려요. 동의하기 어려우면 고객센터로 문의해 주세요</p>
              </div>
            )}
            {awaitingSeller(c as never) && <p className="mt-3 text-xs text-gray-500">판매자가 상품을 검수하고 있어요 (24시간 안에 처리, 늦어지면 자동 승인)</p>}
            {withdrawable(c as never) && (
              <form action={withdrawClaimAction.bind(null, c.claim_no)} className="mt-4">
                <button className="btn-outline">신청 철회</button>
                <span className="ml-2 text-xs text-gray-500">회수가 시작되기 전까지 철회할 수 있어요</span>
              </form>
            )}
          </div>

          <div className="rounded-lg border border-gray-200">
            <p className="border-b border-gray-100 px-4 py-3 font-bold">상품</p>
            <ul className="divide-y divide-gray-100">
              {d.items.map((ci) => (
                <li key={ci.id} className="flex items-center gap-3 px-4 py-3">
                  <img src={ci.image_url ?? ""} alt="" className="h-12 w-12 rounded object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1">{ci.product_name}</p>
                    <p className="text-xs text-gray-500">{(ci.option_text ?? "단일 상품") + " · " + ci.quantity + "개"}</p>
                    {d.exchangeTo != null && <p className="text-xs font-semibold text-brand-700">{"→ " + d.exchangeTo + "(으)로 교환"}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-gray-200 p-4">
            <dl className="space-y-1">
              <div className="flex justify-between"><dt className="text-gray-500">사유</dt><dd>{reasonLabel(c.reason_code)}</dd></div>
              {c.reason_detail != null && (
                <div className="flex justify-between gap-4"><dt className="shrink-0 text-gray-500">내용</dt><dd className="text-right">{c.reason_detail}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-gray-500">부담</dt><dd>{c.fault === "SELLER" ? "판매자" : "고객"}</dd></div>
              {c.pickup_method != null && (
                <div className="flex justify-between"><dt className="text-gray-500">회수 방법</dt><dd>{PICKUP_LABEL[c.pickup_method] ?? c.pickup_method}</dd></div>
              )}
              {c.return_shipping_fee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-gray-500">{c.claim_type === "EXCHANGE" ? "교환 배송비 (모의 결제)" : "반품비 (환불액에서 차감)"}</dt>
                  <dd>{num(c.return_shipping_fee) + "원"}</dd>
                </div>
              )}
              {c.claim_type !== "EXCHANGE" && (
                <div className="flex justify-between border-t border-gray-100 pt-1 font-bold">
                  <dt>{c.status === "COMPLETED" ? "환불 금액" : "환불 예정 금액"}</dt>
                  <dd>{num(c.refund_amount) + "원"}</dd>
                </div>
              )}
            </dl>
            {d.refunds.map((r) => (
              <p key={r.id} className="mt-2 text-xs text-arrival">{"✓ " + fmtDateTime(r.created_at) + " " + (REFUND_METHOD_LABEL[r.method] ?? r.method) + "(으)로 " + num(r.amount) + "원 환불 완료"}</p>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
