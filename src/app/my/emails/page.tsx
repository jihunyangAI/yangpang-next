import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fmtDateTime } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";

export const metadata = { title: "메일함 (모의) - YangPang" };

/** 메일함 (모의) */
export default async function EmailsPage() {
  const me = await requireMe();
  const [mails, unread] = await Promise.all([
    sql`select id, subject, body, created_at, read_at from mock_email where member_id = ${me.id} order by created_at desc, id desc limit 100`,
    sql`select count(*)::int n from mock_email where member_id = ${me.id} and read_at is null`.then((r) => r[0].n as number),
  ]);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="emails" />
        <section className="min-w-0 flex-1 text-sm">
          <h1 className="text-xl font-bold">메일함 <span className="text-base font-normal text-gray-500">(모의)</span></h1>
          <p className="mb-4 mt-1 text-xs text-gray-500">
            YangPang이 보낸 것처럼 기록한 이메일이에요. 실제 메일은 보내지 않아요. 받을지 말지는 <Link href="/my/notifications" className="underline">알림 설정</Link>에서 바꿀 수 있어요.
            {unread > 0 && <span className="font-bold text-brand-700">{" · 안 읽은 메일 " + unread + "통"}</span>}
          </p>
          {mails.length === 0 && <p className="rounded-lg border border-gray-200 py-12 text-center text-gray-500">받은 메일이 없어요</p>}
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-lg border border-gray-200 bg-white">
            {mails.map((m) => {
              const read = m.read_at != null;
              return (
                <li key={m.id}>
                  <Link href={`/my/emails/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${read ? "bg-transparent" : "bg-brand-600"}`}></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${read ? "text-gray-600" : "font-bold"}`}>{m.subject}</span>
                      <span className="block truncate text-xs text-gray-400">{m.body}</span>
                    </span>
                    <span className="shrink-0 text-xs text-gray-400">{fmtDateTime(m.created_at)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
