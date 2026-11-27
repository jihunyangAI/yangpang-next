import "server-only";
import { getMe, type Me } from "./auth";
import { BusinessError } from "./flash";

/**
 * 화면 버튼(서버 액션) 공통 결과.
 * - ok: 성공 (data 포함)
 * - error: 업무 규칙 위반 문구 → 토스트 (Java BusinessException + htmx 토스트)
 * - login: 로그인이 필요 → 로그인 화면으로 (Java HtmxAwareEntryPoint)
 */
export type ActionResult<T = undefined> = { ok: true; data: T; message?: string } | { ok: false; error: string } | { ok: false; login: string };

export async function run<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message };
  } catch (e) {
    if (e instanceof BusinessError) return { ok: false, error: e.message };
    throw e;
  }
}

/** 로그인해야 하는 버튼. back: 로그인 후 돌아올 화면 주소 */
export async function runAuthed<T>(back: string | null | undefined, fn: (me: Me) => Promise<T>, message?: string): Promise<ActionResult<T>> {
  const me = await getMe();
  if (!me) {
    const safe = back && back.startsWith("/") && !back.startsWith("//") ? back : null;
    return { ok: false, login: "/login" + (safe ? "?continue=" + encodeURIComponent(safe) : "") };
  }
  return run(() => fn(me), message);
}
