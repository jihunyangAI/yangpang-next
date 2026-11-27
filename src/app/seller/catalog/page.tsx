import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { sellerCatalog } from "@/lib/seller/queries";
import { addOfferAction } from "@/app/actions/seller";
import { num } from "@/lib/format";

export const metadata = { title: "기존 상품에 판매 추가 - YangPang 셀러센터" };

/** 카탈로그 매칭: 기존 상품 옵션에 내 판매 오퍼 추가 */
export default async function SellerCatalogPage({ searchParams }: PageProps<"/seller/catalog">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : null;
  const rows = await sellerCatalog(seller.id, q);
  return (
    <main>
      <h1 className="mb-1 text-xl font-bold">기존 상품에 판매 추가</h1>
      <p className="mb-4 text-xs text-gray-500">같은 상품은 하나의 상품 페이지를 함께 씁니다(카탈로그 매칭). 내 가격·재고만 정하면 되고, 아이템 위너가 되면 구매자에게 기본으로 보입니다.</p>
      <form action="/seller/catalog" method="get" className="mb-4 flex gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="상품명 또는 상품번호" className="input max-w-sm bg-white" autoFocus />
        <button className="btn-outline bg-white">찾기</button>
      </form>
      {q != null && rows.length === 0 && (
        <p className="rounded-lg bg-white p-8 text-center text-gray-400">
          찾는 상품이 없어요.{" "}
          <Link href="/seller/products/new" className="text-indigo-700 underline">
            새 상품으로 등록
          </Link>
          하세요
        </p>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg bg-white">
          <table className="w-full min-w-[820px] text-left">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-3 py-2">상품 / 옵션</th>
                <th className="px-3 py-2">현재 위너</th>
                <th className="px-3 py-2">판매자 수</th>
                <th className="px-3 py-2">내 판매 조건</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => (
                <tr key={r.itemId}>
                  <td className="max-w-xs px-3 py-2">
                    <a href={`/products/${r.productId}`} target="_blank" className="line-clamp-1 font-medium hover:underline">
                      {r.productName}
                    </a>
                    <span className="text-xs text-gray-400">{"#" + r.productId + " · " + (r.optionText ?? "단일 상품")}</span>
                  </td>
                  <td className="px-3 py-2">
                    {r.winnerPrice != null && <span className="font-bold">{num(r.winnerPrice) + "원"}</span>}
                    <span className="block text-xs text-gray-400">{r.winnerSeller}</span>
                  </td>
                  <td className="px-3 py-2">{r.offerCount}</td>
                  <td className="px-3 py-2">
                    {r.mine ? (
                      <span className="badge bg-indigo-50 text-indigo-700">판매 중</span>
                    ) : (
                      <form action={addOfferAction} className="flex items-center gap-2">
                        <input type="hidden" name="itemId" value={r.itemId} />
                        <input name="listPrice" type="number" min={0} step={10} defaultValue={r.winnerPrice ?? undefined} className="input h-8 w-24" title="정가" />
                        <input name="salePrice" type="number" min={100} step={10} defaultValue={r.winnerPrice ?? undefined} className="input h-8 w-24" title="판매가" required />
                        <input name="stock" type="number" min={1} defaultValue={30} className="input h-8 w-16" title="재고" />
                        <button className="btn-primary h-8 bg-indigo-700 px-3 hover:bg-indigo-800">판매하기</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
