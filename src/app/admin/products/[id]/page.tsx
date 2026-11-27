import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { adminProduct, categoryLeaves, PRODUCT_STATUSES } from "@/lib/admin/catalog";
import { DELIVERY_LABEL, type DeliveryType } from "@/lib/delivery";
import { updateOfferAction, updateProductAction } from "@/app/actions/admin1";

export const metadata = { title: "상품 상세 - YangPang 관리자" };

/** 관리자 상품 상세: 기본 정보, 옵션별 판매 오퍼 가격·재고 (Java admin/product-detail.html) */
export default async function AdminProductDetailPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const id = Number((await params).id);
  const d = Number.isInteger(id) ? await adminProduct(id) : null;
  if (!d) notFound();
  const { p, offers } = d;
  const leaves = await categoryLeaves();
  // 저장 후 다시 그릴 때 입력칸이 새 값으로 바뀌도록 (기본값만 쓰는 입력칸은 그대로 남으므로)
  const ver = new Date(p.updated_at).getTime();
  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{`#${p.id} ${p.name}`}</h1>
        <a href={`/products/${p.id}`} target="_blank" className="text-brand-700 hover:underline">
          쇼핑몰에서 보기 ↗
        </a>
      </div>

      <form
        key={`p-${ver}`}
        action={updateProductAction.bind(null, p.id)}
        className="grid gap-4 rounded-lg bg-white p-6 md:grid-cols-[1fr_280px_160px_auto] md:items-end"
      >
        <label className="block">
          <span className="mb-1 block font-semibold">상품명</span>
          <input name="name" defaultValue={p.name} required className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">카테고리</span>
          <select name="categoryId" defaultValue={p.category_id} className="input">
            {leaves.map((l) => (
              <option key={l.id} value={l.id}>
                {l.path}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">상태</span>
          <select name="status" defaultValue={p.status} className="input">
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primary">저장</button>
      </form>

      <div className="rounded-lg bg-white">
        <p className="border-b border-gray-100 px-6 py-3 font-bold">
          옵션별 판매 오퍼 <span className="font-normal text-gray-500">(가격·재고를 바꾸면 목록 대표가·품절 표시가 자동으로 맞춰집니다)</span>
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-4 py-2">옵션</th>
                <th className="px-4 py-2">판매자</th>
                <th className="px-4 py-2">배송</th>
                <th className="px-4 py-2">정가</th>
                <th className="px-4 py-2">판매가</th>
                <th className="px-4 py-2">재고</th>
                <th className="px-4 py-2">상태</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {offers.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-2">{v.optionText ?? "단일 상품"}</td>
                  <td className="px-4 py-2 text-gray-600">{v.seller_name}</td>
                  <td className="px-4 py-2 text-gray-600">{DELIVERY_LABEL[v.delivery_type as DeliveryType] ?? v.delivery_type}</td>
                  <td colSpan={5} className="px-4 py-2">
                    <form
                      key={`v-${v.id}-${new Date(v.updated_at).getTime()}`}
                      action={updateOfferAction.bind(null, p.id, v.id)}
                      className="flex items-center gap-2"
                    >
                      <input name="listPrice" type="number" min={0} step={100} defaultValue={v.list_price} className="input w-28 py-1.5" aria-label="정가" />
                      <input name="salePrice" type="number" min={100} step={100} defaultValue={v.sale_price} className="input w-28 py-1.5" aria-label="판매가" />
                      <input
                        name="stock"
                        type="number"
                        min={0}
                        defaultValue={v.stock}
                        className={`input w-20 py-1.5 ${v.stock === 0 ? "border-sale text-sale" : ""}`}
                        aria-label="재고"
                      />
                      <select name="status" defaultValue={v.status} className="input w-28 py-1.5" aria-label="상태">
                        {PRODUCT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button className="btn-outline py-1.5">저장</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
