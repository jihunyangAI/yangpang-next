import Link from "next/link";
import { categoryRoots } from "@/lib/categories";

export const metadata = { title: "전체 카테고리 - YangPang" };

/** 전체 카테고리 (모바일 하단 탭바 "카테고리") */
export default async function CategoriesPage() {
  const roots = await categoryRoots();
  return (
    <main className="container-page flex-1 py-6">
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight">전체 카테고리</h1>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {roots.map((top) => (
          <section key={top.id} className="card p-5">
            <Link href={`/category/${top.id}`} className="mb-3 flex items-center justify-between">
              <h2 className="section-title">{top.name}</h2>
              <span className="text-sm text-gray-500">전체 ›</span>
            </Link>
            <div className="flex flex-wrap gap-2">
              {top.children.map((mid) => (
                <Link key={mid.id} href={`/category/${mid.id}`} className="rounded-full bg-gray-100 px-3.5 py-2 text-sm text-gray-800 hover:bg-brand-50 hover:text-brand-700">
                  {mid.name}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
