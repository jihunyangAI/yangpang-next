import Link from "next/link";
import { layoutData } from "@/lib/layout-data";
import { attendanceMonth, STREAK_DAYS } from "@/lib/attendance";
import { dayOfWeek } from "@/lib/kst";
import { num } from "@/lib/format";
import { checkInAction } from "@/app/actions/attendance";

export const metadata = { title: "출석체크 - YangPang" };

/** 출석체크 (기획서 §18) */
export default async function AttendancePage() {
  const { me, policy } = await layoutData();
  const m = await attendanceMonth(me?.id ?? null);
  // 달력 칸 (일요일 시작, 앞쪽 빈칸은 date가 null)
  const cells: { date: string | null; day: number; reward: number | null; today: boolean; future: boolean }[] = [];
  for (let i = 0; i < dayOfWeek(m.first); i++) cells.push({ date: null, day: 0, reward: null, today: false, future: false });
  for (let d = 1; d <= m.length; d++) {
    const date = m.first.slice(0, 8) + String(d).padStart(2, "0");
    cells.push({ date, day: d, reward: m.days.get(date) ?? null, today: date === m.today, future: date > m.today });
  }
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-xl px-4 py-6 text-sm md:py-8">
        <div className="rounded-3xl bg-gradient-to-br from-yellow-300 to-orange-300 p-6 text-center">
          <p className="text-4xl">📅</p>
          <h1 className="mt-2 text-2xl font-black">매일 출석체크</h1>
          <p className="mt-1 text-gray-800">
            하루 한 번 {num(policy.ATTENDANCE_DAILY_CASH)}원, {STREAK_DAYS}일 연속이면 {num(policy.ATTENDANCE_STREAK_BONUS)}원 더 (양팡캐시, 모의)
          </p>
          {me ? (
            <>
              {!m.checkedToday ? (
                <form action={checkInAction} className="mt-4">
                  <button className="h-12 rounded-full bg-gray-900 px-8 text-base font-bold text-white hover:bg-black">오늘 출석하기</button>
                </form>
              ) : (
                <p className="mt-4 inline-block rounded-full bg-white/70 px-5 py-2 font-bold">✅ 오늘 출석 완료 · 내일 또 만나요</p>
              )}
              <p className="mt-3 text-xs text-gray-700">지금 {m.streak}일 연속 · 이번 달 {num(m.totalReward)}원 적립</p>
            </>
          ) : (
            <Link href="/login?continue=/attendance" className="mt-4 inline-block rounded-full bg-gray-900 px-8 py-3 font-bold text-white">로그인하고 출석하기</Link>
          )}
        </div>

        <section className="mt-5 rounded-3xl bg-white p-5">
          <h2 className="mb-3 text-center font-bold">{m.year}년 {m.month}월</h2>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {["일", "월", "화", "수", "목", "금", "토"].map((d) => (
              <span key={d} className="pb-1 text-gray-400">{d}</span>
            ))}
            {cells.map((c, i) => (
              <div key={i}
                className={`flex aspect-square flex-col items-center justify-center rounded-xl ${c.date == null ? "" : c.reward != null ? "bg-yellow-100" : c.today ? "ring-2 ring-orange-400" : "bg-gray-50"}`}>
                {c.date != null && (
                  <>
                    <span className={c.future ? "text-gray-300" : ""}>{c.day}</span>
                    {c.reward != null && <span className="text-base leading-none" title={`${c.reward}원`}>🟡</span>}
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
        <p className="mt-3 text-center text-xs text-gray-500">
          날짜는 시뮬레이션 시계 기준이에요. 적립 내역은 <Link href="/my/cash" className="underline">양팡캐시</Link>에서 볼 수 있어요.
        </p>
      </div>
    </main>
  );
}
