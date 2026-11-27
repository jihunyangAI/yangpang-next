import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safePath } from "./auth";
import { BusinessError, setFlash } from "./flash";

/**
 * 폼 전송(POST → redirect) 공통 처리 (Java: RedirectAttributes flashMessage + BusinessException 핸들러).
 * 성공하면 ok 문구를 토스트로 띄우고 to로 옮긴다 (to는 함수 결과로 정할 수도 있다).
 * 업무 규칙 위반이면 그 문구를 띄우고 errTo, 없으면 보던 화면(Referer)으로 (Java 예외 핸들러와 같음).
 */
export async function flashRedirect<T>(
  fn: () => Promise<T>,
  ok: string | null | ((r: T) => string | null),
  to: string | ((r: T) => string),
  errTo?: string,
): Promise<never> {
  let target: string;
  try {
    const r = await fn();
    const msg = typeof ok === "function" ? ok(r) : ok;
    if (msg) await setFlash(msg);
    target = typeof to === "function" ? to(r) : to;
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
    target = errTo ?? (await refererPath()) ?? (typeof to === "string" ? to : "/");
  }
  redirect(target);
}

/** 보던 화면 주소 (같은 사이트일 때만) */
export async function refererPath(): Promise<string | null> {
  const r = (await headers()).get("referer");
  if (!r) return null;
  try {
    const u = new URL(r);
    return safePath(u.pathname + u.search);
  } catch {
    return null;
  }
}

/** 화면(GET)에서 업무 규칙 위반: 토스트를 띄우고 보던 화면으로 (Java 예외 핸들러) */
export async function failBack(e: unknown, fallback = "/"): Promise<never> {
  if (!(e instanceof BusinessError)) throw e;
  await setFlash(e.message);
  redirect((await refererPath()) ?? fallback);
}

export const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return v == null ? "" : String(v);
};
export const optStr = (f: FormData, k: string) => {
  const v = f.get(k);
  return v == null || String(v).trim() === "" ? null : String(v);
};
export const int = (f: FormData, k: string, d = 0) => {
  const n = parseInt(String(f.get(k) ?? ""), 10);
  return Number.isFinite(n) ? n : d;
};
export const optInt = (f: FormData, k: string) => {
  const n = parseInt(String(f.get(k) ?? ""), 10);
  return Number.isFinite(n) ? n : null;
};
export const bool = (f: FormData, k: string) => {
  const v = f.get(k);
  return v === "true" || v === "on" || v === "1";
};
