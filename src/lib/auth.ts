import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { sql } from "./db";
import { now } from "./clock";

/**
 * 로그인 (Java: Spring Security 폼 로그인 + remember-me).
 * 쿠키에는 서명한 회원 id만 넣고, 등급·역할은 요청마다 DB에서 읽는다 (GradeRefreshInterceptor와 같은 효과).
 */
const COOKIE = "yp_session";
const REMEMBER_DAYS = 14;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET이 설정되지 않았습니다 (16자 이상)");
  return new TextEncoder().encode(s);
}

export type Me = {
  id: number;
  email: string;
  name: string;
  phone: string;
  grade: "NORMAL" | "PLUS" | "BIZ";
  role: "USER" | "SELLER" | "ADMIN";
  isPlus: boolean;
  isBiz: boolean;
  isAdmin: boolean;
  isSeller: boolean;
  adultVerified: boolean;
};

async function sessionMemberId(): Promise<number | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const id = Number(payload.sub);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

/** 지금 로그인한 회원 (없으면 null). 요청 하나 안에서는 한 번만 읽는다 */
export const getMe = cache(async (): Promise<Me | null> => {
  const id = await sessionMemberId();
  if (id == null) return null;
  const rows = await sql`
    select id, email, name, phone, grade, role, status, adult_verified_at from member where id = ${id}`;
  const m = rows[0];
  if (!m || m.status !== "ACTIVE") return null;
  // 성인 인증은 1년 유효 (AdultVerificationService)
  const verifiedAt = m.adult_verified_at ? new Date(m.adult_verified_at).getTime() : 0;
  return {
    id: m.id,
    email: m.email,
    name: m.name,
    phone: m.phone,
    grade: m.grade,
    role: m.role,
    isPlus: m.grade === "PLUS",
    isBiz: m.grade === "BIZ",
    isAdmin: m.role === "ADMIN",
    isSeller: m.role === "SELLER",
    adultVerified: verifiedAt > 0 && verifiedAt + 365 * 86_400_000 > (await now()).getTime(),
  };
});

/** 지금 요청 주소 (로그인 뒤 돌아올 곳) — proxy.ts가 x-yp-path 헤더로 넣어 준다 */
export async function currentPath(): Promise<string> {
  const h = await headers();
  return h.get("x-yp-path") ?? "/";
}

/** 로그인해야 하는 화면: 아니면 로그인 화면으로 (continue에 지금 주소) */
export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login?continue=" + encodeURIComponent(await currentPath()));
  return me;
}

export async function requireAdmin(): Promise<Me> {
  const me = await requireMe();
  if (!me.isAdmin) redirect("/?denied");
  return me;
}

export async function requireSeller(): Promise<Me> {
  const me = await requireMe();
  if (!me.isSeller) redirect("/seller/apply");
  return me;
}

/** 비밀번호 확인 ({bcrypt} 접두어는 Java DelegatingPasswordEncoder 형식) */
export async function checkPassword(raw: string, stored: string): Promise<boolean> {
  const hash = stored.startsWith("{bcrypt}") ? stored.slice(8) : stored;
  if (!hash.startsWith("$2")) return false;
  return bcrypt.compare(raw, hash);
}

export async function hashPassword(raw: string): Promise<string> {
  return "{bcrypt}" + (await bcrypt.hash(raw, 10));
}

export async function startSession(memberId: number, remember: boolean) {
  const days = remember ? REMEMBER_DAYS : 1;
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(memberId))
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // 자동 로그인을 고르지 않으면 브라우저를 닫을 때 사라지는 쿠키
    ...(remember ? { maxAge: days * 86400 } : {}),
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** 오픈 리다이렉트 방지 (SafeRedirect.sameSitePath) */
export function safePath(path: string | null | undefined): string | null {
  if (!path || !path.trim()) return null;
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return null;
  if (path.includes("\r") || path.includes("\n")) return null;
  if (path.startsWith("/login") || path.startsWith("/logout")) return null;
  return path;
}
