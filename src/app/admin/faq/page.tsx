import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminFaqs } from "@/lib/admin/cs";
import { CS_CATEGORIES, csCategoryLabel } from "@/lib/cs";
import { deleteFaqAction, saveFaqAction } from "@/app/actions/admin1";

export const metadata = { title: "FAQ 관리 - YangPang 관리자" };

function CategorySelect({ value }: { value?: string }) {
  return (
    <select name="category" defaultValue={value} className="input h-9 w-48 py-0 text-sm" aria-label="분류">
      {CS_CATEGORIES.map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** FAQ 추가·수정·삭제 (Java admin/faq.html) */
export default async function AdminFaqPage() {
  await requireAdmin();
  const faqs = await adminFaqs();
  return (
    <main className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">
          FAQ 관리 <span className="text-base font-normal text-gray-500">{faqs.length}개</span>
        </h1>
        <Link href="/admin/cs" className="text-sm text-gray-500 hover:underline">
          ‹ 1:1 문의
        </Link>
      </div>

      <details className="rounded-lg bg-white p-4 text-sm">
        <summary className="cursor-pointer font-bold">새 FAQ 추가</summary>
        <form action={saveFaqAction} className="mt-3 grid gap-2">
          <div className="flex gap-2">
            <CategorySelect />
            <input name="sortOrder" type="number" defaultValue={10} className="input h-9 w-24 py-0 text-sm" aria-label="순서" />
          </div>
          <input name="question" required maxLength={200} className="input text-sm" placeholder="질문" />
          <textarea name="answer" required rows={3} className="input text-sm" placeholder="답변"></textarea>
          <button className="btn-primary h-9 w-32 text-sm">추가</button>
        </form>
      </details>

      {faqs.map((f) => (
        <details key={f.id} className="rounded-lg bg-white p-4 text-sm">
          <summary className="cursor-pointer">
            <span className="badge mr-1 bg-gray-100 text-gray-600">{csCategoryLabel(f.category)}</span>
            <b>{f.question}</b> <span className="text-xs text-gray-400">· 본 수 {f.view_count}</span>
          </summary>
          <form key={`${f.id}-${f.question}-${f.sort_order}-${f.category}`} action={saveFaqAction} className="mt-3 grid gap-2">
            <input type="hidden" name="id" value={f.id} />
            <div className="flex gap-2">
              <CategorySelect value={f.category} />
              <input name="sortOrder" type="number" defaultValue={f.sort_order} className="input h-9 w-24 py-0 text-sm" aria-label="순서" />
            </div>
            <input name="question" required maxLength={200} defaultValue={f.question} className="input text-sm" aria-label="질문" />
            <textarea name="answer" required rows={3} className="input text-sm" defaultValue={f.answer} aria-label="답변"></textarea>
            <div className="flex gap-2">
              <button className="btn-primary h-9 w-24 text-sm">저장</button>
            </div>
          </form>
          <form action={deleteFaqAction.bind(null, f.id)} className="mt-2">
            <button className="text-xs text-rose-600 hover:underline">이 FAQ 지우기</button>
          </form>
        </details>
      ))}
    </main>
  );
}
