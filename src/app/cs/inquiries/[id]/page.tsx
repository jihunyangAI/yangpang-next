import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { csCategoryLabel, myCsInquiry } from "@/lib/cs";
import { fmtDateTime } from "@/lib/kst";

export const metadata = { title: "1:1 문의 - YangPang" };

export default async function CsInquiryPage({ params }: PageProps<"/cs/inquiries/[id]">) {
  const me = await requireMe();
  const i = await myCsInquiry(me.id, Number((await params).id) || 0);
  if (!i) notFound();
  const answered = i.status === "ANSWERED";
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-2xl px-4 py-6 text-sm md:py-8">
        <Link href="/cs/inquiries" className="text-xs text-gray-500 hover:underline">‹ 1:1 문의 내역</Link>
        <div className="mt-2 rounded-3xl bg-white p-5">
          <p className="text-xs text-gray-500">
            <span className={`badge ${answered ? "bg-emerald-50 text-emerald-700" : "bg-yellow-100 text-yellow-800"}`}>{answered ? "답변 완료" : "답변 대기"}</span>{" "}
            <span>{csCategoryLabel(i.category) + " · " + fmtDateTime(i.created_at)}</span>
            {i.order_no != null && <Link href={`/my/orders/${i.order_no}`} className="ml-1 font-mono underline">{i.order_no}</Link>}
          </p>
          <h1 className="mt-2 text-lg font-bold">{i.title}</h1>
          <p className="mt-2 whitespace-pre-line text-gray-700">{i.content}</p>
        </div>
        {answered ? (
          <div className="mt-3 rounded-3xl bg-sea-50 p-5">
            <p className="font-bold text-sea-700">YangPang 고객센터 답변 <span className="font-normal text-gray-500">{"· " + fmtDateTime(i.answered_at)}</span></p>
            <p className="mt-2 whitespace-pre-line text-gray-800">{i.answer}</p>
          </div>
        ) : (
          <p className="mt-3 rounded-3xl bg-gray-50 p-5 text-gray-500">운영자가 확인하고 있어요. 답변이 달리면 알림함으로 알려 드려요.</p>
        )}
      </div>
    </main>
  );
}
