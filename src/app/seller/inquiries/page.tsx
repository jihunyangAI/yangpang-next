import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { sellerInquiries } from "@/lib/seller/queries";
import { answerInquiryAction } from "@/app/actions/seller";
import { fmtDateTime } from "@/lib/kst";

export const metadata = { title: "상품문의 - YangPang 셀러센터" };

/** 내가 판매 오퍼를 가진 상품에 달린 문의와 답변 */
export default async function SellerInquiriesPage({ searchParams }: PageProps<"/seller/inquiries">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const all = sp.all === "true";
  const inquiries = await sellerInquiries(seller.id, !all);
  return (
    <main>
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">상품문의</h1>
      <p className="mb-4 text-xs text-gray-500">
        내가 판매 오퍼를 가진 상품에 달린 문의입니다. 같은 상품을 파는 다른 판매자나 운영자가 먼저 답변하면 답변완료로 바뀝니다. 비밀글도 판매자에게는 보입니다.
      </p>
      <nav className="mb-4 flex flex-wrap gap-1">
        <Link href="/seller/inquiries" className={`rounded-full px-3 py-1.5 ${!all ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
          답변 대기
        </Link>
        <Link href="/seller/inquiries?all=true" className={`rounded-full px-3 py-1.5 ${all ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
          전체
        </Link>
      </nav>

      {inquiries.length === 0 && <p className="card px-4 py-10 text-center text-gray-400">답변을 기다리는 문의가 없어요</p>}
      <ul className="space-y-3">
        {inquiries.map((q) => (
          <li key={q.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
              <Link href={`/products/${q.productId}`} className="line-clamp-1 font-medium text-gray-900 hover:underline">
                {q.productName}
              </Link>
              <span>
                <span className="badge bg-gray-100 text-gray-600">{q.typeLabel}</span> {q.secret && <span className="badge bg-gold/15 text-[#7a5b12]">비밀글</span>}{" "}
                <span>{q.asker + " · " + fmtDateTime(q.createdAt)}</span>
              </span>
            </div>
            <p className="mt-2 whitespace-pre-line">{"Q. " + q.content}</p>
            {q.answered ? (
              <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-3 text-gray-700">{(q.answeredBy === "SELLER" ? "판매자 답변 · " : "운영자 답변 · ") + q.answer}</p>
            ) : (
              <form action={answerInquiryAction.bind(null, q.id)} className="mt-3 flex flex-col gap-2 md:flex-row">
                <textarea name="answer" required maxLength={2000} rows={2} placeholder="답변을 입력하세요" className="input min-w-0 flex-1" />
                <button className="btn-primary h-10 px-5 md:self-end">답변 등록</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
