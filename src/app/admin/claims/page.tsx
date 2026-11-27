import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminClaims, ONGOING_CLAIM } from "@/lib/admin/orders";
import { CLAIM_STATUS_LABEL, CLAIM_TYPE_LABEL, reasonLabel } from "@/lib/claims";
import { num } from "@/lib/format";
import { Pager, qs } from "@/components/admin/Pager";
import { advanceClaimAction } from "@/app/actions/admin1";

export const metadata = { title: "취소·반품·교환 - YangPang 관리자" };

/** 관리자 클레임 목록, 다음 단계로 강제 진행 (Java admin/claims.html) */
export default async function AdminClaimsPage({ searchParams }: PageProps<"/admin/claims">) {
  await requireAdmin();
  const sp = await searchParams;
  const all = sp.all === "true";
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await adminClaims(all, page - 1);
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">
          취소·반품·교환 <span className="text-base font-normal text-gray-500">{r.total}건</span>
        </h1>
        <div className="flex gap-2 text-sm">
          <Link href="/admin/claims" className={`rounded-full px-3 py-1.5 ${!all ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            진행 중
          </Link>
          <Link href="/admin/claims?all=true" className={`rounded-full px-3 py-1.5 ${all ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            전체
          </Link>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-4 py-2">신청번호</th>
              <th className="px-4 py-2">유형</th>
              <th className="px-4 py-2">주문</th>
              <th className="px-4 py-2">상품</th>
              <th className="px-4 py-2">사유</th>
              <th className="px-4 py-2 text-right tabular-nums">환불</th>
              <th className="px-4 py-2">상태</th>
              <th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {r.claims.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 font-mono text-xs">{c.claim_no}</td>
                <td className="px-4 py-2">{CLAIM_TYPE_LABEL[c.claim_type] ?? c.claim_type}</td>
                <td className="px-4 py-2">
                  <Link href={`/admin/orders/${c.order_no}`} className="font-mono text-xs text-brand-700 hover:underline">
                    {c.order_no}
                  </Link>
                </td>
                <td className="max-w-[220px] truncate px-4 py-2">{(c.products[0] ?? "") + (c.products.length > 1 ? ` 외 ${c.products.length - 1}` : "")}</td>
                <td className="px-4 py-2">{`${reasonLabel(c.reason_code)} (${c.fault === "SELLER" ? "판매자" : "고객"})`}</td>
                <td className="px-4 py-2 text-right tabular-nums">{num(c.refund_amount)}</td>
                <td className="px-4 py-2">
                  <span className="badge bg-sea-50 text-sea-700">{CLAIM_STATUS_LABEL[c.status] ?? c.status}</span>
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {c.claim_type !== "CANCEL" && ONGOING_CLAIM.includes(c.status) && (
                    <form action={advanceClaimAction.bind(null, c.claim_no)}>
                      <button className="text-xs text-brand-700 hover:underline">다음 단계 ›</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.claims.length === 0 && <p className="mt-4 text-center text-gray-500">해당하는 신청이 없어요</p>}
      <Pager totalPages={r.totalPages} page={page} href={(n) => qs("/admin/claims", { all: all ? "true" : null, page: n })} />
    </main>
  );
}
