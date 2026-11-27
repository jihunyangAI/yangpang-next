import "server-only";
import { randomInt } from "node:crypto";
import { now } from "./clock";
import { clearSigned, readSigned, writeSigned } from "./signed-cookie";

/**
 * 모의 휴대폰 인증 (Java MockPhoneVerification). 실제 문자를 보내지 않고 번호를 화면에 보여 준다.
 * 3분 유효 (시뮬레이션 시계 기준, Java와 같음). 상태는 서명한 쿠키에 둔다.
 */
const COOKIE = "yp_phone";
const TTL_MS = 3 * 60_000;

type State = { phone: string; code: string; expiresAt: number; verified: boolean };

export async function issuePhoneCode(phone: string): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await writeSigned(COOKIE, { phone, code, expiresAt: (await now()).getTime() + TTL_MS, verified: false }, 60 * 60);
  return code;
}

export async function confirmPhoneCode(phone: string, code: string): Promise<boolean> {
  const s = await readSigned<State>(COOKIE);
  if (!s) return false;
  const ok = s.phone === phone && s.code === code && (await now()).getTime() < s.expiresAt;
  if (ok) await writeSigned(COOKIE, { ...s, verified: true }, 60 * 60);
  return ok;
}

export async function isPhoneVerified(phone: string): Promise<boolean> {
  const s = await readSigned<State>(COOKIE);
  return !!s && s.verified && s.phone === phone;
}

export async function clearPhoneVerification() {
  await clearSigned(COOKIE);
}

/** 010-1234-5678 형태 (11자리가 아니면 그대로) — SignupForm.normalizedPhone */
export function normalizedPhone(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length !== 11) return phone ?? "";
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

/** 010으로 시작하는 11자리만 010-1234-5678로, 아니면 null — AccountRecoveryController.normalizePhone */
export function strictPhone(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  return /^010\d{8}$/.test(d) ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : null;
}

export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,20}$/;
