import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

/**
 * 서명한 쿠키 (Java HttpSession 대신). 내용은 읽을 수 있지만 고칠 수 없다 — 숨길 값은 넣지 않는다.
 * 모의 인증번호처럼 어차피 화면에 보여 주는 값과 진행 상태만 담는다.
 */
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET이 설정되지 않았습니다 (16자 이상)");
  return new TextEncoder().encode("signed-cookie:" + s);
}

export async function writeSigned(name: string, payload: Record<string, unknown>, maxAgeSeconds: number) {
  const token = await new SignJWT({ v: payload })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(name)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(secret());
  (await cookies()).set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function readSigned<T>(name: string): Promise<T | null> {
  const token = (await cookies()).get(name)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { subject: name });
    return (payload.v as T) ?? null;
  } catch {
    return null;
  }
}

export async function clearSigned(name: string) {
  (await cookies()).delete(name);
}
