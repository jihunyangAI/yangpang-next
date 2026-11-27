import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminDeals } from "@/lib/admin/ops";
import { num } from "@/lib/format";
import { fmtDateTime } from "@/lib/kst";
import { createDealAction, rotateDealsAction } from "@/app/actions/admin-ops";

export const metadata = { title: "오늘의 특가 - YangPang 관리자" };

/** 오늘의 특가 관리: 진행 현황, 직접 등록, 지금 교체 (Java admin/deals.html) */
export default async function AdminDealsPage() {
  await requireAdmin();
  const deals = await adminDeals();
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">오늘의 특가</h1>
        <div className="flex gap-2">
          <a href="/deals" target="_blank" className="btn-outline bg-white">고객 화면 ›</a>
          <form action={rotateDealsAction}><button className="btn-outline bg-white">자동 특가 지금 교체</button></form>
        </div>
      </div>

      <form action={createDealAction} className="mb-6 flex flex-wrap items-end gap-2 card p-4">
        <label><span className="mb-1 block text-xs text-gray-500">판매 오퍼 번호</span><input name="vendorItemId" type="number" required className="input w-32" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">특가</span><input name="dealPrice" type="number" min={10} step={10} required className="input w-28" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">한정 수량</span><input name="quantity" type="number" min={1} defaultValue={10} required className="input w-24" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">1회 최대</span><input name="maxPerOrder" type="number" min={1} defaultValue={1} className="input w-20" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">1인 최대</span><input name="maxPerMember" type="number" min={1} defaultValue={1} className="input w-20" /></label>
        <button className="btn-primary">특가 등록</button>
        <p className="w-full text-xs text-gray-400">지금부터 오늘 특가 기간이 끝날 때(다음 07:00)까지 진행됩니다. 판매 오퍼 번호는 상품 관리 상세에서 확인할 수 있어요.</p>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">번호</th><th className="px-3 py-2">상품</th><th className="px-3 py-2 text-right tabular-nums">특가 / 판매가</th>
              <th className="px-3 py-2">판매</th><th className="px-3 py-2 text-right tabular-nums">주문</th><th className="px-3 py-2">제한</th><th className="px-3 py-2">기간</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {deals.map((d) => (
              <tr key={d.id} className={d.live ? "" : "text-gray-400"}>
                <td className="px-3 py-2">
                  <span>{d.id}</span>{" "}
                  <span className={`badge ${d.source === "ADMIN" ? "bg-gold/15 text-[#7a5b12]" : "bg-gray-100 text-gray-500"}`}>{d.source === "ADMIN" ? "직접" : "자동"}</span>
                </td>
                <td className="max-w-xs px-3 py-2">
                  <Link href={`/products/${d.productId}`} target="_blank" className="line-clamp-1 hover:underline">{d.name}</Link>
                  <span className="text-xs text-gray-400">{"오퍼 #" + d.vendorItemId}</span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <b className="text-sale">{num(d.dealPrice)}</b>
                  <span className="block text-xs">{num(d.salePrice)}</span>
                </td>
                <td className="px-3 py-2">
                  <b>{d.sold + " / " + d.quantity}</b> {d.sold >= d.quantity && <span className="badge bg-brand-50 text-brand-700">완판</span>}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{d.orders}</td>
                <td className="px-3 py-2 text-xs">{`1회 ${d.maxPerOrder} · 1인 ${d.maxPerMember}`}</td>
                <td className="px-3 py-2 text-xs">{fmtDateTime(d.startsAt) + " ~ " + fmtDateTime(d.endsAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {deals.length === 0 && <p className="p-8 text-center text-gray-400">특가가 없어요. 시뮬레이터가 07:00에 자동으로 고르거나 &quot;지금 교체&quot;를 눌러 보세요</p>}
      </div>
    </main>
  );
}
