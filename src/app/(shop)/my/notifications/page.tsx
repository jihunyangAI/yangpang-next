/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { notificationPreferences } from "@/lib/notifications";
import { pageNumbers } from "@/lib/catalog";
import { fmtDateTime } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { deleteNotificationAction, notificationSettingsAction, readAllAction } from "@/app/actions/notifications";

export const metadata = { title: "알림함 - YangPang" };

const TYPE_LABEL: Record<string, string> = { ORDER: "주문", DELIVERY: "배송", CLAIM: "취소·반품", PRICE_DROP: "가격 인하", RESTOCK: "재입고", BENEFIT: "혜택" };
const TYPE_ICON: Record<string, string> = { ORDER: "🧾", DELIVERY: "🚚", CLAIM: "↩️", PRICE_DROP: "📉", RESTOCK: "📦", BENEFIT: "🎁" };
const TABS: [string, string][] = [["all", "전체"], ["order", "주문·배송"], ["wish", "찜 알림"], ["benefit", "혜택"]];

function typesOf(tab: string | undefined): string[] | null {
  switch (tab) {
    case "order": return ["ORDER", "DELIVERY", "CLAIM"];
    case "wish": return ["PRICE_DROP", "RESTOCK"];
    case "benefit": return ["BENEFIT"];
    default: return null;
  }
}

/** 알림함 (기획서 MY-10) */
export default async function NotificationsPage({ searchParams }: PageProps<"/my/notifications">) {
  const me = await requireMe();
  const sp = await searchParams;
  const rawTab = typeof sp.tab === "string" ? sp.tab : undefined;
  const types = typesOf(rawTab);
  const tab = types == null ? "all" : rawTab!;
  const page = Math.max(1, Number(sp.page) || 1);
  const size = 30;
  const filter = types == null ? sql`` : sql`and type in ${sql(types)}`;
  const [items, count, prefs] = await Promise.all([
    sql`select * from notification where member_id = ${me.id} ${filter} order by created_at desc, id desc offset ${(page - 1) * size} limit ${size}`,
    sql`select count(*)::int n from notification where member_id = ${me.id} ${filter}`,
    notificationPreferences(me.id),
  ]);
  const total = count[0].n as number;
  const totalPages = Math.ceil(total / size);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="notifications" />
        <section className="min-w-0 max-w-2xl flex-1 text-sm">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="text-2xl font-extrabold tracking-tight">알림함</h1>
            <form action={readAllAction}>
              <input type="hidden" name="tab" value={tab} />
              <button className="text-xs text-gray-500 underline">모두 읽음</button>
            </form>
          </div>
          <nav className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
            {TABS.map(([k, label]) => (
              <Link key={k} href={k === "all" ? "/my/notifications" : `/my/notifications?tab=${k}`}
                className={`shrink-0 rounded-full px-4 py-1.5 ${tab === k ? "bg-gray-900 text-white" : "bg-gray-100 hover:bg-gray-200"}`}>{label}</Link>
            ))}
          </nav>

          {total === 0 ? (
            <p className="rounded-lg bg-gray-50 py-16 text-center text-gray-400">알림이 없어요</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {items.map((n) => {
                const read = n.read_at != null;
                return (
                  <li key={n.id} className={`flex items-start gap-3 px-4 py-3 ${read ? "" : "bg-brand-50/40"}`}>
                    <Link href={`/my/notifications/${n.id}`} className="flex min-w-0 flex-1 items-start gap-3">
                      {n.image_url != null ? (
                        <img src={n.image_url} alt="" className="h-12 w-12 shrink-0 rounded-md bg-gray-50 object-cover" />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-gray-100 text-xl">{TYPE_ICON[n.type]}</span>
                      )}
                      <span className="min-w-0">
                        <span className="text-xs text-gray-400"><span>{TYPE_LABEL[n.type]}</span> · <span>{fmtDateTime(n.created_at)}</span></span>
                        <b className={`mt-0.5 block ${read ? "font-medium text-gray-600" : ""}`}>
                          {!read && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-sale align-middle"></span>}
                          <span>{n.title}</span>
                        </b>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-gray-500">{n.body}</span>
                      </span>
                    </Link>
                    <form action={deleteNotificationAction.bind(null, n.id)}>
                      <button className="text-gray-300 hover:text-gray-500" aria-label="알림 삭제">✕</button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
          {totalPages > 1 && (
            <nav className="mt-4 flex flex-wrap justify-center gap-1">
              {pageNumbers(page, totalPages).map((p) => (
                <Link key={p} href={`/my/notifications?tab=${tab}&page=${p}`} className={`min-w-8 rounded-md px-2.5 py-1.5 text-center ${p === page ? "bg-gray-900 text-white" : "bg-gray-100"}`}>{p}</Link>
              ))}
            </nav>
          )}

          <form action={notificationSettingsAction} className="mt-8 rounded-lg bg-gray-50 p-4">
            <p className="font-bold">알림 받기 설정</p>
            <p className="mt-1 text-xs text-gray-500">
              사이트 안 알림함에 쌓이고, 이메일은 보낸 것처럼 <Link href="/my/emails" className="underline">메일함(모의)</Link>에만 남아요. 문자·푸시는 보내지 않아요 (연구용 데모)
            </p>
            <label className="mt-3 flex items-center gap-2"><input type="checkbox" name="delivery" value="true" defaultChecked={prefs.delivery} className="h-4 w-4 accent-brand-600" /> 배송 진행 알림 (출고·배송완료)</label>
            <label className="mt-2 flex items-center gap-2"><input type="checkbox" name="wish" value="true" defaultChecked={prefs.wish} className="h-4 w-4 accent-brand-600" /> 찜한 상품 가격 인하·재입고 알림</label>
            <label className="mt-2 flex items-center gap-2"><input type="checkbox" name="email" value="true" defaultChecked={prefs.email} className="h-4 w-4 accent-brand-600" /> 이메일로도 받기 (모의)</label>
            <p className="ml-6 text-xs text-gray-400">
              {prefs.marketing ? "혜택·찜 알림 이메일도 받아요 (마케팅 수신 동의함)" : "혜택·찜 알림 이메일은 마케팅 수신에 동의해야 받아요 (회원정보에서 바꿀 수 있어요)"}
            </p>
            <p className="mt-2 text-xs text-gray-400">주문·결제·취소·환불처럼 꼭 알아야 하는 알림은 알림함에서 끌 수 없어요</p>
            <button className="btn-outline mt-3 h-9 bg-white">저장</button>
          </form>
        </section>
      </div>
    </main>
  );
}
