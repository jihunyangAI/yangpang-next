import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { csOrderOptions, CS_CATEGORIES } from "@/lib/cs";
import { askCsAction } from "@/app/actions/cs";

export const metadata = { title: "1:1 문의하기 - YangPang" };

export default async function CsInquiryFormPage({ searchParams }: PageProps<"/cs/inquiries/new">) {
  const me = await requireMe();
  const sp = await searchParams;
  const orderNo = typeof sp.orderNo === "string" ? sp.orderNo : "";
  const orders = await csOrderOptions(me.id);
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-2xl px-4 py-6 text-sm md:py-8">
        <Link href="/cs" className="text-xs text-gray-500 hover:underline">‹ 고객센터</Link>
        <h1 className="mb-4 mt-1 text-2xl font-extrabold tracking-tight">1:1 문의하기</h1>
        <form action={askCsAction} className="space-y-4 card p-5">
          <label className="block">
            <span className="mb-1 block font-semibold">문의 유형</span>
            <select name="category" required className="input">
              {CS_CATEGORIES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">관련 주문 <span className="font-normal text-gray-400">(선택)</span></span>
            <select name="orderNo" className="input" defaultValue={orders.some((o) => o.order_no === orderNo) ? orderNo : ""}>
              <option value="">선택 안 함</option>
              {orders.map((o) => <option key={o.order_no} value={o.order_no}>{o.order_no + " · " + o.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">제목</span>
            <input name="title" required maxLength={60} className="input" placeholder="예: 배송지를 바꾸고 싶어요" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">내용 <span className="font-normal text-gray-400">(10~2,000자)</span></span>
            <textarea name="content" required minLength={10} maxLength={2000} rows={6} className="input" placeholder="문의 내용을 자세히 적어 주세요. 개인정보(카드번호 등)는 적지 마세요." />
          </label>
          <p className="text-xs text-gray-500">운영자가 확인해 답변해요. 답변이 달리면 알림함으로 알려 드려요. 답변 대기 문의는 5건까지 남길 수 있어요.</p>
          <button className="btn-primary h-11 w-full">문의 남기기</button>
        </form>
      </div>
    </main>
  );
}
