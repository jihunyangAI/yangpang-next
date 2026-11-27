import "server-only";
import { cookies } from "next/headers";

/**
 * 다음 화면에 한 번 보여 줄 토스트 문구 (Java: flash attribute "flashMessage").
 * 쿠키로 넘기고, 레이아웃이 읽어 토스트로 띄운 뒤 클라이언트가 지운다.
 */
const COOKIE = "yp_flash";

export async function setFlash(message: string) {
  (await cookies()).set(COOKIE, encodeURIComponent(message), { path: "/", maxAge: 60, sameSite: "lax" });
}

export async function peekFlash(): Promise<string | null> {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return null;
  }
}

/** 업무 규칙 위반 (Java BusinessException) — 화면에 그대로 보여 줄 문구 */
export class BusinessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessError";
  }
}
