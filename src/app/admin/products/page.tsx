import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminProducts, isProductStatus, PRODUCT_STATUSES } from "@/lib/admin/catalog";
import { DELIVERY_LABEL, type DeliveryType } from "@/lib/delivery";
import { num } from "@/lib/format";
import { Pager, qs } from "@/components/admin/Pager";

export const metadata = { title: "상품 관리 - YangPang 관리자" };

/** 관리자 상품 목록 (Java admin/products.html) */
export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = isProductStatus(sp.status) ? sp.status : null;
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await adminProducts(q, status, page - 1);
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">
          상품 관리 <span className="text-base font-normal text-gray-500">{r.total}개</span>
        </h1>
        <Link href="/admin/products/new" className="btn-primary">
          + 직매입 상품 등록
        </Link>
      </div>
      <form action="/admin/products" method="get" className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="상품명·브랜드·상품번호" className="input max-w-xs bg-white" />
        <select name="status" defaultValue={status ?? ""} className="input w-auto bg-white">
          <option value="">전체 상태</option>
          {PRODUCT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button className="btn-outline">검색</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-4 py-2">번호</th>
              <th className="px-4 py-2">상품명</th>
              <th className="px-4 py-2">카테고리</th>
              <th className="px-4 py-2 text-right tabular-nums">대표 판매가</th>
              <th className="px-4 py-2">배송</th>
              <th className="px-4 py-2">상태</th>
              <th className="px-4 py-2 text-right tabular-nums">판매량</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {r.products.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-4 py-2 text-gray-500">{p.id}</td>
                <td className="px-4 py-2">
                  <Link href={`/admin/products/${p.id}`} className="font-medium text-brand-700 hover:underline">
                    {p.name}
                  </Link>
                  {p.brand_name != null && <span className="block text-xs text-gray-400">{p.brand_name}</span>}
                </td>
                <td className="px-4 py-2 text-gray-600">{p.category_name}</td>
                <td className="px-4 py-2 text-right tabular-nums">{num(p.rep_sale_price)}원</td>
                <td className="px-4 py-2">{p.rep_delivery_type != null ? (DELIVERY_LABEL[p.rep_delivery_type as DeliveryType] ?? p.rep_delivery_type) : "-"}</td>
                <td className="px-4 py-2">
                  <span className={`badge ${p.status === "ON_SALE" ? "bg-fresh/10 text-fresh" : "bg-gray-100 text-gray-500"}`}>{p.status}</span>
                  {p.sold_out && <span className="badge bg-brand-50 text-brand-700">품절</span>}
                </td>
                <td className="px-4 py-2 text-right text-gray-600">{num(p.sales_count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager totalPages={r.totalPages} page={page} href={(n) => qs("/admin/products", { q, status, page: n })} />
    </main>
  );
}
