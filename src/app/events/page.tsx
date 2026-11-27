import Link from "next/link";
import { Fan, Strip } from "@/components/Visual";
import { layoutData } from "@/lib/layout-data";
import { liveExhibitions, themeGradient } from "@/lib/display";
import { exhibitionPhotos } from "@/lib/visuals";
import { fmtDate } from "@/lib/kst";
import { num } from "@/lib/format";
import { sql } from "@/lib/db";

export const metadata = { title: "기획전 - YangPang" };

/** 기획전 목록 + 상시 이벤트 (출석체크·친구초대) */
export default async function EventsPage() {
  const { policy } = await layoutData();
  const [events, counts] = await Promise.all([
    liveExhibitions(),
    sql`select exhibition_id, count(*)::int as n from exhibition_product group by exhibition_id`,
  ]);
  const allPics = await Promise.all(events.map((e) => exhibitionPhotos(e.id, 3)));
  const countOf = new Map(counts.map((r) => [r.exhibition_id as number, r.n as number]));
  return (
    <main className="flex-1">
      <div className="container-page py-6">
        <h1 className="text-2xl font-black">🎪 기획전</h1>
        <p className="mt-1 text-sm text-gray-500">테마별로 골라 모은 상품과 전용 쿠폰</p>
        {/* 상시 이벤트 */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Link href="/attendance" className="block rounded-xl bg-gradient-to-r from-yellow-300 to-orange-300 p-6 transition hover:opacity-95">
            <p className="text-xs font-semibold text-gray-700">매일 · 상시</p>
            <h2 className="mt-1 text-xl font-black">📅 출석체크</h2>
            <p className="mt-1 text-sm text-gray-800">하루 한 번 {num(policy.ATTENDANCE_DAILY_CASH)}원, 7일 연속이면 보너스</p>
          </Link>
          <Link href="/my/invite" className="block rounded-xl bg-gradient-to-r from-sky-300 to-indigo-300 p-6 transition hover:opacity-95">
            <p className="text-xs font-semibold text-gray-700">상시</p>
            <h2 className="mt-1 text-xl font-black">💌 친구초대</h2>
            <p className="mt-1 text-sm text-gray-800">친구도 나도 {num(policy.INVITE_REWARD_CASH)}원씩 양팡캐시</p>
          </Link>
        </div>
        {events.length === 0 && <p className="py-16 text-center text-gray-400">진행 중인 기획전이 없어요</p>}
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {events.map((e, i) => {
            const pics = allPics[i];
            return (
              <li key={e.id}>
                <Link href={`/events/${e.slug}`}
                  className={`relative flex min-h-[176px] flex-col overflow-hidden rounded-3xl bg-gradient-to-r p-6 text-white transition hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center ${themeGradient(e.theme)}`}>
                  {/* 모바일: 위쪽 사진 띠 / 넓은 화면: 오른쪽 펼친 사진 */}
                  <div className="-mx-6 -mt-6 mb-4 sm:hidden"><Strip urls={pics} height="h-28" /></div>
                  <div className="absolute right-2 top-1/2 hidden -translate-y-1/2 scale-90 sm:block"><Fan urls={pics} size="md" /></div>
                  <div className="relative sm:max-w-[58%]">
                    <p className="text-xs font-semibold opacity-80">{fmtDate(e.startsAt)} ~ {fmtDate(e.endsAt)}</p>
                    <h2 className="mt-1 text-xl font-black">{e.title}</h2>
                    <p className="mt-1 text-sm opacity-90">{e.subtitle}</p>
                    <p className="mt-3 text-xs font-bold">
                      <span>상품 {countOf.get(e.id) ?? 0}개</span>
                      {e.couponId != null && <span className="ml-1 rounded bg-white/25 px-1.5 py-0.5">🎟️ 전용 쿠폰</span>}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
