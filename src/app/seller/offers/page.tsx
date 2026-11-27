import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { sellerOffers } from "@/lib/seller/queries";
import { updateOfferAction } from "@/app/actions/seller";
import { num } from "@/lib/format";

export const metadata = { title: "판매 상품 - YangPang 셀러센터" };

/** 판매 상품(오퍼) 목록과 가격·재고·상태 수정 */
export default async function SellerOffersPage({ searchParams }: PageProps<"/seller/offers">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : null;
  const losing = sp.losing === "true";
  const offers = await sellerOffers(seller.id, q, losing);
  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">
          판매 상품 <span className="text-base font-normal text-gray-500">{offers.length >= 200 ? "200개까지 표시 · 검색으로 좁혀 보세요" : offers.length + "개"}</span>
        </h1>
        <div className="flex gap-2">
          <Link href="/seller/products/new" className="btn-primary">
            + 새 상품 등록
          </Link>
          <Link href="/seller/catalog" className="btn-outline bg-white">
            기존 상품에 판매 추가
          </Link>
        </div>
      </div>
      <form action="/seller/offers" method="get" className="mb-4 flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="상품명" className="input max-w-xs bg-white" />
        <label className="flex items-center gap-1">
          <input type="checkbox" name="losing" value="true" defaultChecked={losing} /> 위너 아닌 것만
        </label>
        <button className="btn-outline bg-white">검색</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-left">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">상품 / 옵션</th>
              <th className="px-3 py-2">위너</th>
              <th className="px-3 py-2 text-right tabular-nums">경쟁 최저가</th>
              <th className="px-3 py-2">정가</th>
              <th className="px-3 py-2">판매가</th>
              <th className="px-3 py-2">재고</th>
              <th className="px-3 py-2">상태</th>
              <th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {offers.map((o) => (
              <tr key={o.id}>
                <td className="max-w-xs px-3 py-2">
                  <Link href={`/products/${o.productId}`} className="line-clamp-1 font-medium hover:underline">
                    {o.productName}
                  </Link>
                  <span className="text-xs text-gray-400">{(o.optionText ?? "단일 상품") + " · " + o.deliveryLabel}</span>
                </td>
                <td className="px-3 py-2">
                  {o.winner ? <span className="badge bg-sea-50 text-sea-600">위너</span> : <span className="badge bg-gray-100 text-gray-500">-</span>}
                  {o.competitors > 0 && <span className="block text-xs text-gray-400">{"경쟁 " + o.competitors}</span>}
                </td>
                <td className={`px-3 py-2 text-right ${o.lowestOther != null && o.lowestOther < o.salePrice ? "font-bold text-sale" : ""}`}>
                  {o.lowestOther == null ? "-" : num(o.lowestOther) + "원"}
                </td>
                <td colSpan={5} className="px-3 py-2">
                  {/* key: 저장 뒤 새 값으로 입력칸을 다시 그린다 */}
                  <form key={`${o.listPrice}-${o.salePrice}-${o.stock}-${o.status}`} action={updateOfferAction.bind(null, o.id)} className="flex items-center gap-2">
                    <input name="listPrice" type="number" min={0} step={10} defaultValue={o.listPrice} className="input h-8 w-24" />
                    <input name="salePrice" type="number" min={100} step={10} defaultValue={o.salePrice} className="input h-8 w-24" />
                    <input name="stock" type="number" min={0} defaultValue={o.stock} className="input h-8 w-20" />
                    <select name="status" defaultValue={o.status} className="input h-8 w-28 py-0 text-sm">
                      <option value="ON_SALE">판매중</option>
                      <option value="STOPPED">판매중지</option>
                    </select>
                    <button className="btn-outline h-8 px-3">저장</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {offers.length === 0 && <p className="p-8 text-center text-gray-400">판매 중인 상품이 없어요</p>}
      </div>
    </main>
  );
}
