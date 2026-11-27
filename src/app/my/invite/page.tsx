import { requireMe } from "@/lib/auth";
import { inviteCodeFor, invitedList } from "@/lib/invite";
import { policies } from "@/lib/policy";
import { baseUrl } from "@/lib/base-url";
import { num } from "@/lib/format";
import { fmtDate } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { CopyButton } from "@/components/client/CopyButton";

export const metadata = { title: "친구초대 - YangPang" };

/** 친구초대 (Java EventController.invite) */
export default async function InvitePage() {
  const me = await requireMe();
  const [code, invited, p, base] = await Promise.all([inviteCodeFor(me.id), invitedList(me.id), policies(), baseUrl()]);
  const link = `${base}/signup?invite=${code}`;
  const r = num(p.INVITE_REWARD_CASH);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="invite" />
        <section className="min-w-0 flex-1 space-y-4 text-sm">
          <div className="rounded-3xl bg-gradient-to-br from-sky-200 to-indigo-200 p-6">
            <h1 className="text-xl font-black">💌 친구초대</h1>
            <p className="mt-1 text-gray-800">
              {`친구가 내 코드로 가입하면 친구에게 ${r}원, 친구가 처음 주문을 결제하면 나에게도 ${r}원 (양팡캐시, 모의). 한 달에 ${p.INVITE_MONTHLY_LIMIT}명까지 받아요.`}
            </p>
            <p className="mt-4 text-xs text-gray-600">내 초대 코드</p>
            <p className="font-mono text-3xl font-black tracking-widest">{code}</p>
            <div className="mt-3 flex gap-2">
              <input readOnly value={link} className="input h-10 min-w-0 flex-1 bg-white font-mono text-xs" aria-label="초대 링크" />
              <CopyButton text={link} className="btn-primary h-10 shrink-0 px-4" />
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white">
            <p className="border-b border-gray-100 px-4 py-3 font-bold">{`초대한 친구 ${invited.length}명`}</p>
            {invited.length === 0 && <p className="px-4 py-8 text-center text-gray-400">아직 초대한 친구가 없어요</p>}
            <ul className="divide-y divide-gray-100">
              {invited.map((f, i) => (
                <li key={i} className="flex items-center justify-between px-4 py-2">
                  <span>
                    <b>{f.maskedName}</b> <span className="text-xs text-gray-400">{fmtDate(f.joinedAt) + " 가입"}</span>
                  </span>
                  <span className={`text-xs ${f.status === "REWARDED" ? "font-bold text-emerald-700" : "text-gray-500"}`}>
                    {f.statusLabel + (f.inviterReward > 0 ? ` · ${num(f.inviterReward)}원` : "")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
