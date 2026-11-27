import { requireAdmin } from "@/lib/auth";
import { categoryRoots, type CatNode } from "@/lib/categories";
import { addCategoryAction, renameCategoryAction } from "@/app/actions/admin-ops";

export const metadata = { title: "카테고리 - YangPang 관리자" };

/** 노드 하나: 이름 변경 + 하위 목록 + 하위 추가 (재귀) */
function Node({ n }: { n: CatNode }) {
  return (
    <div className="space-y-2">
      <form action={renameCategoryAction.bind(null, n.id)} className="flex items-center gap-2">
        <input name="name" defaultValue={n.name} className="input w-48 py-1.5" />
        <button className="text-xs text-gray-500 hover:underline">이름 변경</button>
      </form>
      {n.children.length > 0 && (
        <ul className="ml-4 space-y-2 border-l border-gray-200 pl-4">
          {n.children.map((c) => (
            <li key={c.id}><Node n={c} /></li>
          ))}
        </ul>
      )}
      {n.depth < 4 && (
        <form action={addCategoryAction} className="ml-4 flex items-center gap-2">
          <input type="hidden" name="parentId" value={n.id} />
          <input name="name" required className="input w-48 py-1.5" placeholder={n.name + " 하위 추가"} />
          <button className="text-xs text-brand-700 hover:underline">+ 추가</button>
        </form>
      )}
    </div>
  );
}

/** 관리자 카테고리 관리: 트리 보기, 하위 추가, 이름 변경 (Java admin/categories.html) */
export default async function AdminCategoriesPage() {
  await requireAdmin();
  const roots = await categoryRoots();
  return (
    <main className="max-w-3xl">
      <h1 className="mb-1 text-xl font-bold">카테고리</h1>
      <p className="mb-4 text-xs text-gray-500">하위 추가는 상품이 없는 카테고리에서만 됩니다. 바꾼 내용은 쇼핑몰 메뉴에 바로 반영됩니다.</p>

      <form action={addCategoryAction} className="mb-4 flex gap-2 rounded-lg bg-white p-4">
        <input name="name" required placeholder="새 대분류 이름" className="input" />
        <button className="btn-primary shrink-0">대분류 추가</button>
      </form>

      <div className="space-y-2">
        {roots.map((top) => (
          <details key={top.id} className="rounded-lg bg-white">
            <summary className="cursor-pointer px-4 py-3 font-bold">
              <span>{top.name}</span> <span className="font-normal text-gray-400">{"#" + top.id}</span>
            </summary>
            <div className="border-t border-gray-100 px-4 py-3">
              <Node n={top} />
            </div>
          </details>
        ))}
      </div>
    </main>
  );
}
