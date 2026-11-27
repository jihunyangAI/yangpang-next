import { sql } from "./db";

/**
 * 빨리 감을 수 있는 시계 (Java SimulatedClock과 같은 규칙).
 * 시뮬레이션 시각 = base_sim + (실제 지금 - base_real) x speed
 * 상태는 sim_setting 한 줄에 있고, 서버리스 인스턴스마다 5초 동안만 기억한다.
 */
type State = { baseReal: number; baseSim: number; speed: number; autoRun: boolean; at: number };

let cached: State | null = null;
const TTL_MS = 5_000;

async function load(): Promise<State> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached;
  const rows = await sql`select base_real, base_sim, speed, auto_run from sim_setting where id = 1`;
  const r = rows[0];
  cached = r
    ? {
        baseReal: new Date(r.base_real).getTime(),
        baseSim: new Date(r.base_sim).getTime(),
        speed: Number(r.speed),
        autoRun: !!r.auto_run,
        at: Date.now(),
      }
    : { baseReal: Date.now(), baseSim: Date.now(), speed: 1, autoRun: true, at: Date.now() };
  return cached;
}

/** 지금 (시뮬레이션 시각) */
export async function now(): Promise<Date> {
  const s = await load();
  return new Date(s.baseSim + Math.round((Date.now() - s.baseReal) * s.speed));
}

export async function clockState() {
  const s = await load();
  return { speed: s.speed, autoRun: s.autoRun };
}

export function invalidateClock() {
  cached = null;
}

async function save(baseReal: number, baseSim: number, speed: number) {
  await sql`update sim_setting set base_real = ${new Date(baseReal)}, base_sim = ${new Date(baseSim)}, speed = ${speed} where id = 1`;
  invalidateClock();
}

/** 지금 시각을 기준점으로 다시 잡고 배속을 바꾼다 */
export async function setSpeed(speed: number) {
  if (!(speed > 0 && speed <= 100_000)) throw new Error("배속은 0보다 크고 100000 이하");
  const cur = await now();
  await save(Date.now(), cur.getTime(), speed);
}

export async function jump(ms: number) {
  if (ms < 0) throw new Error("과거로는 갈 수 없습니다");
  const s = await load();
  const cur = await now();
  await save(Date.now(), cur.getTime() + ms, s.speed);
}

export async function resetClock() {
  await save(Date.now(), Date.now(), 1);
}

export async function setAutoRun(v: boolean) {
  await sql`update sim_setting set auto_run = ${v} where id = 1`;
  invalidateClock();
}
