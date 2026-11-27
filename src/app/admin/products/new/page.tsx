import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { categoryLeaves } from "@/lib/admin/catalog";
import { createProductAction } from "@/app/actions/admin1";

export const metadata = { title: "직매입 상품 등록 - YangPang 관리자" };

/** 관리자 직매입(1P) 상품 등록 (Java admin/product-new.html) */
export default async function AdminProductNewPage() {
  await requireAdmin();
  const leaves = await categoryLeaves();
  return (
    <main className="max-w-2xl">
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">직매입 상품 등록</h1>
      <p className="mb-6 text-xs text-gray-500">
        양팡 직매입(1P) 상품을 등록합니다. 판매자 상품 등록은 셀러센터(M3)에서 추가됩니다. 이미지는 자동으로 가짜 이미지가 붙습니다.
      </p>

      <form action={createProductAction} className="space-y-5 card p-6">
        <label className="block">
          <span className="mb-1 block font-semibold">카테고리 (소분류)</span>
          <select name="categoryId" required className="input" defaultValue="">
            <option value="">선택하세요</option>
            {leaves.map((l) => (
              <option key={l.id} value={l.id}>
                {l.path}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block font-semibold">
              브랜드 <span className="font-normal text-gray-400">(없으면 새로 생성)</span>
            </span>
            <input name="brandName" className="input" placeholder="예: 모아홈" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">배송</span>
            <select name="deliveryType" className="input">
              <option value="YANGPANG">양팡배송</option>
              <option value="FRESH">양팡프레시 (신선)</option>
            </select>
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block font-semibold">상품명</span>
          <input name="name" required maxLength={200} className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">
            상품 설명 <span className="font-normal text-gray-400">(일반 텍스트, 빈 줄로 문단 구분)</span>
          </span>
          <textarea name="description" rows={4} className="input"></textarea>
        </label>

        <fieldset className="rounded-lg border border-gray-200 p-4">
          <legend className="px-1 font-semibold">
            옵션 <span className="font-normal text-gray-400">(비우면 단일 상품)</span>
          </legend>
          <div className="grid grid-cols-[120px_1fr] gap-2">
            <input name="option1Name" className="input" placeholder="색상" aria-label="첫째 옵션 이름" />
            <input name="option1Values" className="input" placeholder="블랙, 화이트, 네이비 (쉼표로 구분)" aria-label="첫째 옵션 값" />
            <input name="option2Name" className="input" placeholder="사이즈" aria-label="둘째 옵션 이름" />
            <input name="option2Values" className="input" placeholder="S, M, L" aria-label="둘째 옵션 값" />
          </div>
          <p className="mt-2 text-xs text-gray-500">
            옵션 조합(예: 3색 x 3사이즈 = 9개)마다 같은 가격·재고로 판매 오퍼가 만들어집니다. 등록 후 조합별로 수정할 수 있어요.
          </p>
        </fieldset>

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className="mb-1 block font-semibold">정가</span>
            <input name="listPrice" type="number" min={0} step={100} required className="input" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">판매가</span>
            <input name="salePrice" type="number" min={100} step={100} required className="input" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">재고 (조합당)</span>
            <input name="stock" type="number" min={0} defaultValue={100} required className="input" />
          </label>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products" className="btn-outline flex-1">
            취소
          </Link>
          <button type="submit" className="btn-primary flex-1">
            등록
          </button>
        </div>
      </form>
    </main>
  );
}
