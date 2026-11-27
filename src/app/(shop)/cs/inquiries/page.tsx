import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { csCategoryLabel, myCsInquiries } from "@/lib/cs";
import { fmtDate } from "@/lib/kst";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "1:1 문의 내역 - YangPang" };

export default async function CsInquiriesPage() {
  const me = await requireMe();
  const list = await myCsInquiries(me.id);
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-2xl px-4 py-6 text-sm md:py-8">
        <Link href="/cs" className="text-xs text-gray-500 hover:underline">‹ 고객센터</Link>
        <div className="mb-4 mt-1 flex items-center justify-between">
          <h1 className="text-2xl font-extrabold tracking-tight">1:1 문의 내역</h1>
          <Link href="/cs/inquiries/new" className="btn-primary h-9 px-4">문의하기</Link>
        </div>
        {list.length === 0 && <EmptyState icon="chat" action={{ href: "/cs/inquiries/new", label: "1:1 문의하기" }}>문의한 내역이 없어요</EmptyState>}
        <ul className="divide-y divide-gray-100 overflow-hidden card">
          {list.map((i) => {
            const answered = i.status === "ANSWERED";
            return (
              <li key={i.id}>
                <Link href={`/cs/inquiries/${i.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                  <span className={`badge shrink-0 ${answered ? "bg-fresh/10 text-fresh" : "bg-gold/15 text-gray-800"}`}>{answered ? "답변 완료" : "답변 대기"}</span>
                  <span className="min-w-0 flex-1 truncate">{i.title}</span>
                  <span className="shrink-0 text-xs text-gray-400">{csCategoryLabel(i.category) + " · " + fmtDate(i.created_at)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
