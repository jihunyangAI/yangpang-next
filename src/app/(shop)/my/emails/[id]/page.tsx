import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMe, safePath } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fmtDateTime } from "@/lib/kst";
import { Logo } from "@/components/Logo";

export const metadata = { title: "메일 (모의) - YangPang" };

/** 메일 한 통 (모의) */
export default async function EmailPage({ params }: PageProps<"/my/emails/[id]">) {
  const me = await requireMe();
  const id = Number((await params).id) || 0;
  const m = (await sql`select * from mock_email where member_id = ${me.id} and id = ${id}`)[0];
  if (!m) notFound();
  // Java와 같이 DB 시각(now())으로 읽음 표시
  await sql`update mock_email set read_at = now() where id = ${id} and read_at is null`;
  const safeLink = safePath(m.link);
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-xl px-4 py-6 text-sm md:py-8">
        <Link href="/my/emails" className="text-xs text-gray-500 hover:underline">‹ 메일함</Link>
        <p className="mt-2 text-xs text-gray-500">{"받는 사람 " + m.to_email + " · " + fmtDateTime(m.created_at) + " · 모의 발송"}</p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight">{m.subject}</h1>
        {/* 메일 본문처럼 보이는 카드 */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-6 py-4 text-2xl"><Logo /></div>
          <div className="px-6 py-6">
            <p className="whitespace-pre-line leading-relaxed text-gray-800">{m.body}</p>
            {safeLink != null && <Link href={safeLink} className="btn-primary mt-6 h-11 px-6">YangPang에서 확인하기</Link>}
          </div>
          <p className="bg-gray-50 px-6 py-3 text-[11px] text-gray-400">이 메일은 연구용 가상 쇼핑몰 YangPang이 기록만 한 모의 메일이에요. 수신 설정은 마이양팡 &gt; 알림함에서 바꿀 수 있어요.</p>
        </div>
      </div>
    </main>
  );
}
