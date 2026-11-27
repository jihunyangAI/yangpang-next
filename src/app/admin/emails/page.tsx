import { requireAdmin } from "@/lib/auth";
import { mockOutbox } from "@/lib/admin/ops";
import { fmtDateTime } from "@/lib/kst";

export const metadata = { title: "보낸 메일함 (모의) - YangPang 관리자" };

/** 보낸 메일함 (모의) — Java MockEmailController.outbox, admin/emails.html */
export default async function AdminEmailsPage({ searchParams }: PageProps<"/admin/emails">) {
  await requireAdmin();
  const sp = await searchParams;
  const to = typeof sp.to === "string" ? sp.to : null;
  const { mails, today } = await mockOutbox(to);
  return (
    <main className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">보낸 메일함 <span className="text-base font-normal text-gray-500">(모의)</span></h1>
          <p className="text-xs text-gray-500">{`알림을 보낼 때 이메일도 보낸 것처럼 기록해요 (실제 발송 없음) · 오늘 ${today}통 · 최근 100통`}</p>
        </div>
        <form action="/admin/emails" method="get" className="flex gap-2">
          <input name="to" defaultValue={to ?? ""} className="input h-9 w-56 py-0 text-sm" placeholder="받는 사람 이메일로 찾기" aria-label="받는 사람" />
          <button className="btn-outline h-9 bg-white px-4 text-sm">찾기</button>
        </form>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-3 py-2">보낸 시각</th><th className="px-3 py-2">받는 사람</th>
              <th className="px-3 py-2">종류</th><th className="px-3 py-2">제목 · 본문</th><th className="px-3 py-2">읽음</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {mails.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-gray-400">보낸 메일이 없어요</td></tr>
            )}
            {mails.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap px-3 py-2">{fmtDateTime(m.createdAt)}</td>
                <td className="px-3 py-2">{m.to}</td>
                <td className="px-3 py-2">{m.category}</td>
                <td className="max-w-md px-3 py-2"><b className="block truncate">{m.subject}</b><span className="block truncate text-gray-500">{m.body}</span></td>
                <td className="px-3 py-2">{m.read ? "읽음" : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
