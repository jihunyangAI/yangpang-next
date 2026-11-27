import { requireAdmin } from "@/lib/auth";
import { adminBanners } from "@/lib/admin/display";
import { THEMES } from "@/lib/display";
import { fmtDate } from "@/lib/kst";
import { createBannerAction, deleteBannerAction, moveBannerAction, toggleBannerAction } from "@/app/actions/admin-display";

export const metadata = { title: "전시(배너) - YangPang 관리자" };

/** 전시 관리 · 메인 배너 (Java admin/banners.html) */
export default async function AdminBannersPage() {
  await requireAdmin();
  const banners = await adminBanners();
  return (
    <main className="max-w-5xl space-y-6">
      <h1 className="text-xl font-bold">전시 관리 · 메인 배너</h1>

      <div className="space-y-3">
        {banners.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center gap-4 rounded-lg bg-white p-3">
            <div className={`flex h-20 w-56 shrink-0 flex-col justify-center rounded bg-gradient-to-r px-4 text-white ${THEMES[b.theme]?.gradient ?? THEMES.BRAND.gradient}${b.showing ? "" : " opacity-40"}`}>
              <p className="text-[10px] opacity-90">{b.caption}</p>
              <p className="truncate text-sm font-black">{b.title}</p>
            </div>
            <div className="min-w-0 flex-1 text-xs text-gray-600">
              <p><b className="text-sm text-gray-900">{b.title}</b></p>
              <p>{`링크 ${b.linkUrl} · 순서 ${b.sortOrder} · ${THEMES[b.theme]?.label ?? b.theme}`}</p>
              <p>{(b.startsAt ? fmtDate(b.startsAt) : "시작 제한 없음") + " ~ " + (b.endsAt ? fmtDate(b.endsAt) : "종료 제한 없음")}</p>
              <p className={`font-semibold ${b.showing ? "text-arrival" : "text-gray-400"}`}>{b.showing ? "노출 중" : b.active ? "기간 외" : "꺼짐"}</p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <form action={moveBannerAction.bind(null, b.id)} className="flex items-center gap-1">
                <input name="sortOrder" type="number" defaultValue={b.sortOrder} className="w-16 rounded border border-gray-300 px-2 py-1" />
                <button className="text-gray-600 hover:underline">순서</button>
              </form>
              <form action={toggleBannerAction.bind(null, b.id)}>
                <button className="btn-outline py-1">{b.active ? "끄기" : "켜기"}</button>
              </form>
              <form action={deleteBannerAction.bind(null, b.id)}>
                <button className="text-gray-400 hover:text-sale">삭제</button>
              </form>
            </div>
          </div>
        ))}
        {banners.length === 0 && <p className="rounded-lg bg-white p-6 text-center text-gray-500">배너가 없어요 (홈 배너 영역이 숨겨져요)</p>}
      </div>

      <form action={createBannerAction} className="grid gap-3 rounded-lg bg-white p-5 md:grid-cols-3">
        <p className="font-bold md:col-span-3">배너 추가</p>
        <label><span className="mb-1 block font-semibold">작은 문구</span><input name="caption" maxLength={40} className="input" placeholder="예: 연말 기획전" /></label>
        <label><span className="mb-1 block font-semibold">제목</span><input name="title" maxLength={60} required className="input" /></label>
        <label><span className="mb-1 block font-semibold">설명</span><input name="subtitle" maxLength={100} className="input" /></label>
        <label><span className="mb-1 block font-semibold">링크 (사이트 안 경로)</span><input name="linkUrl" required className="input" defaultValue="/coupons" /></label>
        <label>
          <span className="mb-1 block font-semibold">색상</span>
          <select name="theme" className="input">
            {Object.entries(THEMES).map(([k, t]) => (
              <option key={k} value={k}>{t.label}</option>
            ))}
          </select>
        </label>
        <label><span className="mb-1 block font-semibold">순서</span><input name="sortOrder" type="number" defaultValue={10} className="input" /></label>
        <label><span className="mb-1 block font-semibold">시작일 (선택)</span><input name="startsOn" type="date" className="input" /></label>
        <label><span className="mb-1 block font-semibold">종료일 (선택)</span><input name="endsOn" type="date" className="input" /></label>
        <div className="flex items-end"><button className="btn-primary w-full">추가</button></div>
      </form>
    </main>
  );
}
