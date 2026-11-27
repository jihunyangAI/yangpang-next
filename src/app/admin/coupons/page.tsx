import { requireAdmin } from "@/lib/auth";
import { adminCoupons } from "@/lib/admin/ops";
import { categoryRoots } from "@/lib/categories";
import { num } from "@/lib/format";
import { createCouponAction, deactivateCouponAction } from "@/app/actions/admin-ops";

export const metadata = { title: "쿠폰 - YangPang 관리자" };

/** 관리자 쿠폰 관리: 목록, 만들기, 배포 중지 (Java admin/coupons.html) */
export default async function AdminCouponsPage() {
  await requireAdmin();
  const [coupons, categories] = await Promise.all([adminCoupons(), categoryRoots()]);
  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">쿠폰</h1>

      <form action={createCouponAction} className="grid gap-3 card p-5 md:grid-cols-4">
        <label className="md:col-span-2"><span className="mb-1 block font-semibold">이름</span><input name="name" required className="input" placeholder="예: 주방용품 10% 할인" /></label>
        <label>
          <span className="mb-1 block font-semibold">종류</span>
          <select name="kind" className="input"><option value="PRODUCT">상품 쿠폰</option><option value="CART">장바구니 쿠폰</option></select>
        </label>
        <label>
          <span className="mb-1 block font-semibold">대상 카테고리</span>
          <select name="targetCategoryId" className="input">
            <option value="">전체 상품</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block font-semibold">할인 방식</span>
          <select name="discountType" className="input"><option value="AMOUNT">정액(원)</option><option value="RATE">정률(%)</option></select>
        </label>
        <label><span className="mb-1 block font-semibold">할인 값</span><input name="discountValue" type="number" min={1} required className="input" /></label>
        <label><span className="mb-1 block font-semibold">최대 할인 (정률)</span><input name="maxDiscount" type="number" min={0} className="input" /></label>
        <label><span className="mb-1 block font-semibold">최소 주문금액</span><input name="minOrderAmount" type="number" min={0} defaultValue={0} className="input" /></label>
        <label><span className="mb-1 block font-semibold">사용 기간(일)</span><input name="validDays" type="number" min={1} max={365} defaultValue={30} className="input" /></label>
        <label><span className="mb-1 block font-semibold">발급 수량 (비우면 무제한)</span><input name="totalQuantity" type="number" min={1} className="input" /></label>
        <label className="flex items-end gap-2 pb-2"><input type="checkbox" name="signup" value="true" className="h-4 w-4 accent-brand-600" /> 가입 시 자동 지급 (쿠폰존 비노출)</label>
        <div className="flex items-end"><button className="btn-primary w-full">쿠폰 만들기</button></div>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-4 py-2">번호</th><th className="px-4 py-2">이름</th><th className="px-4 py-2">종류</th><th className="px-4 py-2">혜택</th>
              <th className="px-4 py-2">조건</th><th className="px-4 py-2 text-right tabular-nums">발급</th><th className="px-4 py-2">상태</th><th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 text-gray-500">{c.id}</td>
                <td className="px-4 py-2 font-medium">{c.name}</td>
                <td className="px-4 py-2">{c.kind === "CART" ? "장바구니" : "상품"}</td>
                <td className="px-4 py-2">{c.benefit}</td>
                <td className="px-4 py-2 text-xs text-gray-500">
                  {(c.minOrderAmount > 0 ? num(c.minOrderAmount) + "원 이상 · " : "") +
                    c.validDays + "일" +
                    (c.targetCategoryId != null ? " · 카테고리 #" + c.targetCategoryId : "") +
                    (c.autoIssue != null ? " · 가입 자동" : "")}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{c.issuedCount + (c.totalQuantity != null ? " / " + c.totalQuantity : "")}</td>
                <td className="px-4 py-2">
                  <span className={`badge ${c.active ? "bg-fresh/10 text-fresh" : "bg-gray-100 text-gray-500"}`}>{c.active ? "배포중" : "중지"}</span>
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {c.active && (
                    <form action={deactivateCouponAction.bind(null, c.id)}>
                      <button className="text-xs text-gray-500 hover:underline">배포 중지</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
