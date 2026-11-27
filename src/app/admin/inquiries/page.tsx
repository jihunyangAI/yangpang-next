import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { adminProductInquiries } from "@/lib/admin/cs";
import { inquiryTypeLabel } from "@/lib/reviews";
import { fmtDateTime } from "@/lib/kst";
import { answerInquiryAction } from "@/app/actions/admin1";

export const metadata = { title: "상품문의 - YangPang 관리자" };

/** 상품문의 답변 (Java admin/inquiries.html) */
export default async function AdminInquiriesPage({ searchParams }: PageProps<"/admin/inquiries">) {
  await requireAdmin();
  const all = (await searchParams).all === "true";
  const r = await adminProductInquiries(all);
  return (
    <main className="max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">
          상품문의 <span className="text-base font-normal text-gray-500">{r.total}건</span>
        </h1>
        <div className="flex gap-2">
          <Link href="/admin/inquiries" className={`rounded-full px-3 py-1.5 ${!all ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            답변 대기
          </Link>
          <Link href="/admin/inquiries?all=true" className={`rounded-full px-3 py-1.5 ${all ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            전체
          </Link>
        </div>
      </div>
      <ul className="space-y-3">
        {r.inquiries.map((q) => (
          <li key={q.id} className="card p-4">
            <p className="text-xs text-gray-500">
              <a href={`/products/${q.product_id}#qna`} target="_blank" className="text-brand-700 hover:underline">
                상품 #{q.product_id}
              </a>{" "}
              · <span>{inquiryTypeLabel(q.inquiry_type)}</span> · 회원 #<span>{q.member_id}</span> · <span>{fmtDateTime(q.created_at)}</span>{" "}
              {q.secret && <span>· 🔒 비밀글</span>}
            </p>
            <p className="mt-1 whitespace-pre-line">{q.content}</p>
            {q.answer != null ? (
              <p className="mt-2 rounded bg-gray-50 p-2 text-gray-600">A. {q.answer}</p>
            ) : (
              <form action={answerInquiryAction.bind(null, q.id)} className="mt-2 flex gap-2">
                <input name="answer" required className="input" placeholder="답변 입력" aria-label="답변" />
                <button className="btn-primary shrink-0">답변</button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {r.inquiries.length === 0 && <p className="card p-10 text-center text-gray-500">답변을 기다리는 문의가 없어요</p>}
    </main>
  );
}
