import { requireAdmin } from "@/lib/auth";
import { synonyms } from "@/lib/admin/ops";
import { addSynonymAction, deleteSynonymAction } from "@/app/actions/admin-ops";

export const metadata = { title: "검색 동의어 - YangPang 관리자" };

/** 검색 동의어 편집 (Java admin/synonyms.html). Next 버전은 PostgreSQL 검색이 이 표를 바로 읽는다 */
export default async function AdminSynonymsPage() {
  await requireAdmin();
  const list = await synonyms();
  return (
    <main className="max-w-3xl">
      <h1 className="mb-1 text-xl font-bold">검색 동의어</h1>
      <p className="mb-4 text-xs text-gray-500">
        한 줄이 같은 뜻 단어 묶음이에요. 묶음 안의 어느 단어로 찾아도 나머지 단어가 들어간 상품이 함께 나와요.
        (저장하면 검색에 바로 반영돼요. 여러 서버가 떠 있으면 다른 서버는 최대 2분 안에 반영)
      </p>
      <form action={addSynonymAction} className="mb-5 flex gap-2 rounded-lg bg-white p-4">
        <input name="words" required maxLength={300} className="input flex-1" placeholder="노트북, 랩탑" />
        <button className="btn-primary">추가</button>
      </form>
      <ul className="divide-y divide-gray-100 rounded-lg bg-white">
        {list.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="flex flex-wrap gap-1">
              {s.words.map((w, i) => (
                <span key={i} className="rounded bg-gray-100 px-2 py-0.5">{w}</span>
              ))}
            </span>
            <form action={deleteSynonymAction.bind(null, s.id)}>
              <button className="text-xs text-gray-500 underline">지우기</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
