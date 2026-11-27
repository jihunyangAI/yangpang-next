import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { addDays, kstDate } from "./kst";
import { policies } from "./policy";
import { earnCash } from "./cash";
import { BusinessError } from "./flash";

/** 출석체크 (Java AttendanceService). 날짜는 시뮬레이션 시계의 한국 날짜 */
export const STREAK_DAYS = 7;

export const attendanceReward = (streak: number, daily: number, bonus: number) => daily + (streak % STREAK_DAYS === 0 ? bonus : 0);

export async function attendanceToday(): Promise<string> {
  return kstDate(await now());
}

export async function checkIn(memberId: number) {
  const today = await attendanceToday();
  const y = (await sql`select streak from attendance where member_id = ${memberId} and day = ${addDays(today, -1)}`)[0];
  const streak = y ? (y.streak as number) + 1 : 1;
  const p = await policies();
  const daily = p.ATTENDANCE_DAILY_CASH, bonus = p.ATTENDANCE_STREAK_BONUS;
  const reward = attendanceReward(streak, daily, bonus);
  const inserted = await sql`insert into attendance(member_id, day, streak, reward, created_at)
    values (${memberId}, ${today}, ${streak}, ${reward}, ${await now()}) on conflict do nothing returning member_id`;
  if (inserted.length === 0) throw new BusinessError("오늘은 이미 출석했어요. 내일 또 와 주세요");
  await earnCash(memberId, reward, "EARN_EVENT", null,
    "출석체크 " + today + (streak % STREAK_DAYS === 0 ? ` (${streak}일 연속 보너스 포함)` : ""));
  return { streak, reward, bonus: streak % STREAK_DAYS === 0 && bonus > 0 };
}

/** 이번 달 출석 현황: 날짜('YYYY-MM-DD') → 받은 캐시 */
export async function attendanceMonth(memberId: number | null) {
  const today = await attendanceToday();
  const year = +today.slice(0, 4), month = +today.slice(5, 7);
  const first = today.slice(0, 8) + "01";
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = today.slice(0, 8) + String(length).padStart(2, "0");
  const days = new Map<string, number>();
  let streak = 0;
  if (memberId != null) {
    for (const r of await sql`select day, reward from attendance where member_id = ${memberId} and day between ${first} and ${last}`) {
      days.set(r.day as string, r.reward as number);
    }
    const s = (await sql`select streak from attendance where member_id = ${memberId} and day in (${today}, ${addDays(today, -1)})
      order by day desc limit 1`)[0];
    streak = s ? (s.streak as number) : 0;
  }
  const totalReward = [...days.values()].reduce((a, b) => a + b, 0);
  return { year, month, first, length, days, today, checkedToday: days.has(today), streak, totalReward };
}
