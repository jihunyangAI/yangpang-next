import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { csForAdmin } from "@/lib/admin/cs";
import { csCategoryLabel } from "@/lib/cs";
import { fmtDateTime } from "@/lib/kst";
import { answerCsAction } from "@/app/actions/admin1";

export const metadata = { title: "1:1 문의 - YangPang 관리자" };

/** 1:1 문의 답변 (Java admin/cs.html) */
export default async function AdminCsPage({ searchParams }: PageProps<"/admin/cs">) {
  await requireAdmin();
  const status = (await searchParams).status === "ANSWERED" ? "ANSWERED" : "WAITING";
  const inquiries = await csForAdmin(status);
  return (
    <main className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">1:1 문의</h1>
        <nav className="flex gap-1 text-xs">
          <Link href="/admin/cs?status=WAITING" className={`rounded-full px-3 py-1.5 ${status === "WAITING" ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            답변 대기
          </Link>
          <Link href="/admin/cs?status=ANSWERED" className={`rounded-full px-3 py-1.5 ${status === "ANSWERED" ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            답변 완료
          </Link>
          <Link href="/admin/faq" className="rounded-full bg-white px-3 py-1.5 ring-1 ring-gray-200 hover:ring-gray-300">
            FAQ 관리 ›
          </Link>
        </nav>
      </div>
      {inquiries.length === 0 && (
        <p className="card py-10 text-center text-gray-400">{status === "WAITING" ? "답변을 기다리는 문의가 없어요" : "답변한 문의가 없어요"}</p>
      )}
      {inquiries.map((i) => (
        <article key={i.id} className="card p-4 text-sm">
          <p className="text-xs text-gray-500">
            {`${csCategoryLabel(i.category)} · ${i.member_email} · ${fmtDateTime(i.created_at)}${i.order_no != null ? " · 주문 " + i.order_no : ""}`}
          </p>
          <p className="mt-1 font-bold">{i.title}</p>
          <p className="mt-1 whitespace-pre-line text-gray-700">{i.content}</p>
          {i.status !== "ANSWERED" ? (
            <form action={answerCsAction.bind(null, i.id)} className="mt-3 flex gap-2">
              <textarea
                name="answer"
                required
                minLength={5}
                maxLength={2000}
                rows={2}
                className="input min-w-0 flex-1 text-sm"
                placeholder="답변 (회원에게 알림이 가요)"
                aria-label="답변"
              ></textarea>
              <button className="btn-primary h-10 shrink-0 px-4 text-sm">답변</button>
            </form>
          ) : (
            <p className="mt-3 whitespace-pre-line rounded bg-gray-50 p-3 text-gray-700">{`답변 (${fmtDateTime(i.answered_at)}): ${i.answer}`}</p>
          )}
        </article>
      ))}
    </main>
  );
}
