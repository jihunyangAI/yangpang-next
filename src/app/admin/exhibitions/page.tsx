import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminExhibitions, exhibitionCouponOptions } from "@/lib/admin/display";
import { THEMES } from "@/lib/display";
import { now } from "@/lib/clock";
import { addDays, fmtDate, kstDate } from "@/lib/kst";
import { createExhibitionAction, toggleExhibitionAction } from "@/app/actions/admin-display";

export const metadata = { title: "기획전 - YangPang 관리자" };

/** 기획전 관리 (Java admin/exhibitions.html) */
export default async function AdminExhibitionsPage() {
  await requireAdmin();
  const [exhibitions, coupons, t] = await Promise.all([adminExhibitions(), exhibitionCouponOptions(), now()]);
  const today = kstDate(t);
  return (
    <main>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">기획전</h1>
        <a href="/events" target="_blank" className="btn-outline bg-white">고객 화면 ›</a>
      </div>
      <form action={createExhibitionAction} className="mb-6 grid gap-3 card p-4 md:grid-cols-4">
        <label className="md:col-span-2"><span className="mb-1 block text-xs text-gray-500">제목</span><input name="title" required maxLength={100} className="input" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">주소 이름 (/events/…)</span><input name="slug" required className="input" placeholder="winter-sale" /></label>
        <label>
          <span className="mb-1 block text-xs text-gray-500">색상</span>
          <select name="theme" className="input">
            {Object.entries(THEMES).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </label>
        <label className="md:col-span-2"><span className="mb-1 block text-xs text-gray-500">부제</span><input name="subtitle" maxLength={200} className="input" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">시작일</span><input name="startsOn" type="date" required defaultValue={today} className="input" /></label>
        <label><span className="mb-1 block text-xs text-gray-500">종료일</span><input name="endsOn" type="date" required defaultValue={addDays(today, 14)} className="input" /></label>
        <label className="md:col-span-2">
          <span className="mb-1 block text-xs text-gray-500">전용 쿠폰 (선택)</span>
          <select name="couponId" className="input">
            <option value="">없음</option>
            {coupons.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label><span className="mb-1 block text-xs text-gray-500">순서</span><input name="sortOrder" type="number" defaultValue={10} className="input" /></label>
        <div className="flex items-end"><button className="btn-primary w-full">기획전 만들기</button></div>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr><th className="px-3 py-2">제목</th><th className="px-3 py-2">기간</th><th className="px-3 py-2 text-right tabular-nums">상품</th><th className="px-3 py-2">쿠폰</th><th className="px-3 py-2">상태</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {exhibitions.map((e) => (
              <tr key={e.id}>
                <td className="px-3 py-2">
                  <Link href={`/admin/exhibitions/${e.id}`} className="font-medium text-brand-700 hover:underline">{e.title}</Link>
                  <span className="block text-xs text-gray-400">{"/events/" + e.slug}</span>
                </td>
                <td className="px-3 py-2 text-xs">{fmtDate(e.startsAt) + " ~ " + fmtDate(e.endsAt)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{e.productCount}</td>
                <td className="px-3 py-2 text-xs">{e.couponId != null ? "있음" : "-"}</td>
                <td className="px-3 py-2">
                  <span className={`badge ${e.live ? "bg-fresh/10 text-fresh" : "bg-gray-100 text-gray-500"}`}>{e.live ? "노출 중" : e.active ? "기간 외" : "숨김"}</span>
                  <form action={toggleExhibitionAction.bind(null, e.id)} className="inline">
                    <button className="ml-1 text-xs text-gray-500 underline">{e.active ? "숨기기" : "보이기"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
