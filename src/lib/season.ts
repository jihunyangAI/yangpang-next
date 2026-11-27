import "server-only";
import { now } from "./clock";
import { policy } from "./policy";
import { atKst, kstDate, diffDays } from "./kst";

/**
 * 시즌 테마 (design_yangpang.md 3장). 운영 정책 SEASON_THEME: 0 = 자동, 1 = 홀리데이 켜기, 2 = 끄기.
 * 자동이면 시뮬레이션 시계 기준 11월 20일 0시 ~ 12월 26일 오전 7시(KST)에 홀리데이 장식을 켠다.
 */
export type Season = "holiday" | null;

export async function currentSeason(): Promise<Season> {
  const mode = await policy("SEASON_THEME");
  if (mode === 1) return "holiday";
  if (mode === 2) return null;
  const t = await now();
  const year = Number(kstDate(t).slice(0, 4));
  const from = atKst(`${year}-11-20`, 0);
  const to = atKst(`${year}-12-26`, 7);
  return t >= from && t < to ? "holiday" : null;
}

/**
 * 다가오는 크리스마스(12/25)까지 남은 날 — 시뮬레이션 시계 기준.
 * 시즌 장식을 계속 켜 두는 경우(SEASON_THEME=1)를 위해, 12/25가 지나면 다음 해 크리스마스를 센다. 당일은 D-0.
 */
export async function daysUntilChristmas(): Promise<{ days: number; christmasAt: Date; now: Date; year: number }> {
  const t = await now();
  const today = kstDate(t);
  let year = Number(today.slice(0, 4));
  if (today > `${year}-12-25`) year += 1;
  const xmas = `${year}-12-25`;
  return { days: Math.max(0, diffDays(today, xmas)), christmasAt: atKst(xmas, 0), now: t, year };
}
