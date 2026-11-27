/**
 * 한국 시간(KST, UTC+9, 서머타임 없음) 계산 도우미.
 * 서버(Vercel)는 UTC로 돌므로 날짜·요일·시각은 모두 여기서 KST로 바꿔 계산한다.
 */
export const KST_OFFSET = 9 * 3600_000;
export const DAY = 86_400_000;
export const HOUR = 3_600_000;
export const MINUTE = 60_000;

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** KST 기준 'YYYY-MM-DD' */
export function kstDate(d: Date | number): string {
  const t = new Date((typeof d === "number" ? d : d.getTime()) + KST_OFFSET);
  return t.toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD'에 일 수 더하기 */
export function addDays(date: string, days: number): string {
  const t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) + days * DAY;
  return new Date(t).toISOString().slice(0, 10);
}

/** 두 날짜의 차이(일) b - a */
export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY);
}

/** 0=일 … 6=토 */
export function dayOfWeek(date: string): number {
  return new Date(date + "T00:00:00Z").getUTCDay();
}

export function dowText(date: string): string {
  return DOW[dayOfWeek(date)];
}

/** KST 날짜 + 시각 → Date (예: atKst('2026-11-27', 14) = 그날 14:00 KST) */
export function atKst(date: string, hour = 0, minute = 0): Date {
  return new Date(Date.parse(date + "T00:00:00Z") - KST_OFFSET + hour * HOUR + minute * MINUTE);
}

/** KST 시·분 */
export function kstHourMinute(d: Date): { h: number; m: number } {
  const t = new Date(d.getTime() + KST_OFFSET);
  return { h: t.getUTCHours(), m: t.getUTCMinutes() };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toDate(d: Date | string): Date {
  return d instanceof Date ? d : new Date(d);
}

/** 'yyyy.MM.dd' (Formats.date) */
export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  const s = typeof d === "string" && d.length === 10 ? d : kstDate(toDate(d));
  return s.replaceAll("-", ".");
}

/** 'yyyy.MM.dd HH:mm' (Formats.dateTime) */
export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return "";
  const t = new Date(toDate(d).getTime() + KST_OFFSET);
  return `${t.getUTCFullYear()}.${pad(t.getUTCMonth() + 1)}.${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}

/** '11월 21일(금)' (Formats.day) */
export function fmtDay(d: Date | string | null | undefined): string {
  if (!d) return "";
  const s = typeof d === "string" && d.length === 10 ? d : kstDate(toDate(d));
  return `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일(${dowText(s)})`;
}

/** 'M/d(요일)' */
export function fmtMonthDayDow(date: string): string {
  return `${+date.slice(5, 7)}/${+date.slice(8, 10)}(${dowText(date)})`;
}

/** 'MM.dd HH:mm' */
export function fmtShortDateTime(d: Date | string | null | undefined): string {
  if (!d) return "";
  const t = new Date(toDate(d).getTime() + KST_OFFSET);
  return `${pad(t.getUTCMonth() + 1)}.${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}
