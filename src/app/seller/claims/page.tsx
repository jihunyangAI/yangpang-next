import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { CLAIM_TABS, sellerClaims } from "@/lib/seller/queries";
import { CLAIM_STATUS_LABEL, CLAIM_TYPE_LABEL, reasonLabel } from "@/lib/claims";
import { approveClaimAction, rejectClaimAction } from "@/app/actions/seller";
import { fmtDateTime } from "@/lib/kst";
import { num } from "@/lib/format";

export const metadata = { title: "반품·교환 검수 - YangPang 셀러센터" };

/** 판매자배송 상품의 반품·교환 검수 (승인 / 거절) */
export default async function SellerClaimsPage({ searchParams }: PageProps<"/seller/claims">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const tab = CLAIM_TABS.some(([k]) => k === sp.tab) ? (sp.tab as string) : "WAITING";
  const claims = await sellerClaims(seller.id, CLAIM_TABS.find(([k]) => k === tab)![2]);
  return (
    <main>
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">반품·교환 검수</h1>
      <p className="mb-4 text-xs text-gray-500">
        판매자배송 상품의 반품·교환은 회수가 끝나면 판매자가 검수해 <b>승인</b>(환불·교환 재출고) 또는 <b>거절</b>합니다. 거절은 고객 귀책 사유(단순 변심·옵션 잘못 선택)만 가능하며, 회수 완료 후 24시간 안에 처리하지 않으면 자동 승인됩니다.
      </p>
      <nav className="mb-4 flex flex-wrap gap-1">
        {CLAIM_TABS.map(([k, label]) => (
          <Link key={k} href={`/seller/claims?tab=${k}`} className={`rounded-full px-3 py-1.5 ${tab === k ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            {label}
          </Link>
        ))}
      </nav>

      {claims.length === 0 && <p className="card px-4 py-10 text-center text-gray-400">해당하는 신청이 없어요</p>}
      <ul className="space-y-3">
        {claims.map((c) => (
          <li key={c.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <span className={`badge ${c.type === "RETURN" ? "bg-brand-50 text-brand-700" : "bg-sea-50 text-sea-600"}`}>{CLAIM_TYPE_LABEL[c.type]}</span>
                <span className="ml-1 font-mono text-xs">{c.claimNo}</span>
                <span className="ml-1 text-xs text-gray-400">{fmtDateTime(c.requestedAt)}</span>
              </p>
              <span className="badge bg-gray-100 text-gray-600">{CLAIM_STATUS_LABEL[c.status] ?? c.status}</span>
            </div>
            <ul className="mt-2 space-y-1">
              {c.items.map((ci, i) => (
                <li key={i} className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ci.imageUrl ?? undefined} alt="" className="h-10 w-10 rounded object-cover" />
                  <span className="min-w-0">
                    <span className="line-clamp-1">{ci.productName}</span>
                    <span className="text-xs text-gray-400">{(ci.optionText ?? "단일 상품") + " x" + ci.quantity}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-600">
              사유: <b>{reasonLabel(c.reason)}</b> (<span>{c.fault === "SELLER" ? "판매자 귀책" : "고객 귀책"}</span>)
              {c.reasonDetail != null && <span>{" · " + c.reasonDetail}</span>}
            </p>
            {c.type === "RETURN" && c.status !== "REJECTED" && (
              <p className="text-xs text-gray-600">
                {(c.status === "COMPLETED" ? "환불 " : "환불 예정 ") + num(c.refundAmount) + "원 (반품비 " + num(c.returnShippingFee) + "원 차감)"}
              </p>
            )}
            {c.decidedBy != null && (
              <p className="text-xs text-gray-500">{c.decidedBy === "SELLER" ? "판매자가 처리" : c.decidedBy === "SYSTEM" ? "기한 초과로 자동 승인" : "운영자가 처리"}</p>
            )}
            {c.rejectReason != null && <p className="text-xs text-brand-700">{"거절 사유: " + c.rejectReason}</p>}

            {c.awaitingSeller && (
              <div className="mt-3 flex flex-wrap items-start gap-2 border-t border-gray-100 pt-3">
                <form action={approveClaimAction.bind(null, c.claimNo)}>
                  <button className="btn-primary h-9 px-4">승인</button>
                </form>
                {c.rejectable ? (
                  <form action={rejectClaimAction.bind(null, c.claimNo)} className="flex flex-1 flex-wrap gap-2">
                    <input name="reason" required minLength={5} maxLength={300} placeholder="거절 사유 (예: 사용 흔적이 있어 재판매 불가)" className="input h-9 min-w-0 flex-1" />
                    <button className="btn-outline h-9 px-4">거절</button>
                  </form>
                ) : (
                  <p className="self-center text-xs text-gray-400">판매자 귀책 사유라 거절할 수 없어요</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
