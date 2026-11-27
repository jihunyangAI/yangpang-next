import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { adminExhibition } from "@/lib/admin/display";
import { num } from "@/lib/format";
import { addExhibitionProductsAction, removeExhibitionProductAction } from "@/app/actions/admin-display";

export async function generateMetadata({ params }: PageProps<"/admin/exhibitions/[id]">) {
  const id = Number((await params).id);
  const x = Number.isSafeInteger(id) ? await adminExhibition(id) : null;
  return { title: (x?.e.title ?? "기획전") + " - YangPang 관리자" };
}

/** 기획전 상품 구성 (Java admin/exhibition-detail.html) */
export default async function AdminExhibitionDetailPage({ params }: PageProps<"/admin/exhibitions/[id]">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const x = await adminExhibition(id);
  if (!x) notFound();
  const { e, rows, live } = x;
  return (
    <main>
      <p className="text-xs text-gray-500"><Link href="/admin/exhibitions" className="hover:underline">기획전</Link> ›</p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">{e.title}</h1>
        {live && <a href={`/events/${e.slug}`} target="_blank" className="btn-outline bg-white">고객 화면 ›</a>}
      </div>
      <form action={addExhibitionProductsAction.bind(null, e.id)} className="mb-6 flex flex-wrap items-end gap-2 card p-4">
        <label><span className="mb-1 block text-xs text-gray-500">구역 이름</span><input name="section" required maxLength={50} className="input w-40" placeholder="텐트·타프" /></label>
        <label className="min-w-64 flex-1"><span className="mb-1 block text-xs text-gray-500">상품 번호 (쉼표·공백 구분)</span><input name="productIds" required className="input" placeholder="12, 45, 78" /></label>
        <button className="btn-primary">추가</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr><th className="px-3 py-2">구역</th><th className="px-3 py-2">상품</th><th className="px-3 py-2 text-right tabular-nums">대표가</th><th className="px-3 py-2">상태</th><th></th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2 text-xs font-bold">{r.section}</td>
                <td className="px-3 py-2"><span className="text-gray-400">{"#" + r.id}</span> <span>{r.name}</span></td>
                <td className="px-3 py-2 text-right tabular-nums">{r.repSalePrice == null ? "-" : num(r.repSalePrice)}</td>
                <td className="px-3 py-2 text-xs">{r.status + (r.soldOut ? " · 품절" : "")}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <form action={removeExhibitionProductAction.bind(null, e.id, r.id)}>
                    <button className="text-xs text-gray-500 underline">빼기</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-8 text-center text-gray-400">아직 상품이 없어요</p>}
      </div>
    </main>
  );
}
