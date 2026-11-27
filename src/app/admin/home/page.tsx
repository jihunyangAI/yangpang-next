import { requireAdmin } from "@/lib/auth";
import { adminHomeSections } from "@/lib/admin/display";
import { moveHomeAction, saveHomeAction } from "@/app/actions/admin-display";

export const metadata = { title: "홈 화면 구성 - YangPang 관리자" };

/** 홈 화면 구성: 섹션 순서·노출·제목 편집 (Java admin/home.html) */
export default async function AdminHomePage() {
  await requireAdmin();
  const sections = await adminHomeSections();
  return (
    <main className="max-w-3xl">
      <div className="mb-1 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">홈 화면 구성</h1>
        <a href="/" target="_blank" className="btn-outline bg-white">홈 보기 ›</a>
      </div>
      <p className="mb-4 text-xs text-gray-500">섹션 순서·노출 여부·제목을 바꿉니다. 내용(배너·기획전·특가)은 각 메뉴에서 관리하고, 내용이 없는 섹션은 저절로 숨겨져요.</p>

      <form action={saveHomeAction} className="card">
        <ul className="divide-y divide-gray-100">
          {sections.map((s, i) => (
            <li key={s.kind} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {/* 위·아래 이동은 저장 폼 안에서 버튼마다 다른 동작(formAction)으로 */}
              <span className="flex flex-col">
                <button type="submit" formAction={moveHomeAction.bind(null, s.kind, "up")} disabled={i === 0} className="text-xs text-gray-400 hover:text-gray-900 disabled:opacity-30" aria-label="위로">▲</button>
                <button type="submit" formAction={moveHomeAction.bind(null, s.kind, "down")} disabled={i === sections.length - 1} className="text-xs text-gray-400 hover:text-gray-900 disabled:opacity-30" aria-label="아래로">▼</button>
              </span>
              <input type="hidden" name={"order_" + s.kind} defaultValue={s.sortOrder} />
              <code className="w-28 text-xs text-gray-400">{s.kind}</code>
              <input name={"title_" + s.kind} defaultValue={s.title} maxLength={50} className="input min-w-40 flex-1" />
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" name={"visible_" + s.kind} value="true" defaultChecked={s.visible} className="h-4 w-4 accent-brand-600" /> 보이기
              </label>
            </li>
          ))}
        </ul>
        <div className="border-t border-gray-100 p-4">
          <button className="btn-primary">저장</button>
        </div>
      </form>
    </main>
  );
}
