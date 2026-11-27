import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { leafCategories } from "@/lib/seller/catalog";
import { SellerProductForm } from "@/components/client/SellerProductForm";

export const metadata = { title: "새 상품 등록 - YangPang 셀러센터" };

/** 판매자 새 상품 등록 (카테고리 필수 속성 검사) */
export default async function SellerNewProductPage() {
  const { seller } = await sellerCenter();
  const leaves = await leafCategories();
  return (
    <main className="max-w-2xl">
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">새 상품 등록</h1>
      <p className="mb-5 text-xs text-gray-500">
        이미 양팡에 있는 상품이면{" "}
        <Link href="/seller/catalog" className="text-sea-600 underline">
          기존 상품에 판매 추가
        </Link>
        를 이용하세요 (같은 상품 페이지를 함께 씁니다). 배송은 판매자 유형(<b>{seller.sellerTypeLabel}</b>)에 따라 정해집니다.
      </p>
      <SellerProductForm leaves={leaves} />
    </main>
  );
}
