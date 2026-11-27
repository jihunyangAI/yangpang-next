import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { sellerOf } from "@/lib/seller/seller";
import { applySellerAction } from "@/app/actions/seller";

export const metadata = { title: "판매자 입점 신청 - YangPang" };

/** 판매자 입점 신청 (쇼핑 화면 틀 안) */
export default async function SellerApplyPage() {
  const me = await requireMe();
  if (await sellerOf(me.id)) redirect("/seller");
  return (
    <main className="flex-1 py-8">
      <div className="mx-auto w-full max-w-lg px-4 text-sm">
        <h1 className="text-2xl font-extrabold tracking-tight">판매자 입점 신청</h1>
        <p className="mt-1 text-xs text-gray-500">연구용 데모입니다. 실제 사업자 정보를 넣지 마세요 (가짜 번호 000-00-00000 형식).</p>
        <form action={applySellerAction} className="mt-4 space-y-4 card p-6">
          <label className="block">
            <span className="mb-1 block font-semibold">상호</span>
            <input name="name" required maxLength={100} className="input" placeholder="예: 하늘상회" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-semibold">사업자등록번호</span>
              <input name="businessNo" required className="input" placeholder="000-00-12345" pattern="\d{3}-\d{2}-\d{5}" />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold">대표자</span>
              <input name="ceoName" required maxLength={50} className="input" />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block font-semibold">사업장 주소</span>
            <input name="address" required className="input" placeholder="서울특별시 가상구 연구로 1" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">고객센터 전화</span>
            <input name="csPhone" required className="input" placeholder="010-0000-0000" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-semibold">기본 배송비</span>
              <input name="shippingFee" type="number" min={0} max={20000} step={100} defaultValue={3000} required className="input" />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold">
                무료배송 기준 <span className="font-normal text-gray-400">(선택)</span>
              </span>
              <input name="freeThreshold" type="number" min={0} step={1000} className="input" placeholder="30000" />
            </label>
          </div>
          <p className="rounded bg-gray-50 p-3 text-xs text-gray-500">판매자배송(마켓플레이스) 판매자로 입점합니다. 운영자 승인 후 셀러센터를 이용할 수 있어요.</p>
          <button className="btn-primary w-full">신청하기</button>
        </form>
      </div>
    </main>
  );
}
