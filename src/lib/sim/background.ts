import "server-only";
import { after } from "next/server";
import { sql } from "../db";
import { tick } from "./tick";

/**
 * 시뮬레이터 따라잡기 (Java: 5초마다 도는 SimulatorScheduler).
 * Vercel은 서버가 늘 켜져 있지 않으므로, 화면 요청이 올 때 응답을 보낸 뒤(after) 밀린 작업을 처리한다.
 * 여러 요청이 동시에 와도 한 번만 돌도록 DB에서 "마지막 실행 시각"을 조건부로 바꾼 요청만 실행한다.
 */
const MIN_INTERVAL_SECONDS = 5;
let localLast = 0;

export function runSimulatorInBackground() {
  if (Date.now() - localLast < MIN_INTERVAL_SECONDS * 1000) return;
  localLast = Date.now();
  after(async () => {
    try {
      await runIfDue();
    } catch (e) {
      console.warn("[시뮬레이터] 실행 중 오류:", e);
    }
  });
}

/** 마지막 실행이 5초보다 오래됐고 자동 실행이 켜져 있으면 한 번 돈다 */
export async function runIfDue(): Promise<boolean> {
  const claimed = await sql`update sim_tick set last_at = now()
    where id = 1 and (last_at is null or last_at < now() - make_interval(secs => ${MIN_INTERVAL_SECONDS}))
      and (select auto_run from sim_setting where id = 1)
    returning id`;
  if (claimed.length === 0) return false;
  await tick();
  return true;
}
