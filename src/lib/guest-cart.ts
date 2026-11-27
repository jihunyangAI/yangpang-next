import "server-only";
import { cookies } from "next/headers";

/**
 * 비회원 장바구니 (Java GuestCart: 세션 보관 → 여기서는 쿠키). 로그인하면 회원 장바구니로 합친다.
 * 판매 오퍼 id → 수량·선택. 최근에 담은 것이 위로 오도록 넣을 때마다 맨 뒤(=최신)로 옮긴다.
 */
export const GUEST_MAX_LINES = 50;
const COOKIE = "yp_guest_cart";

export type GuestEntry = { v: number; q: number; s: boolean };

export async function readGuestCart(): Promise<GuestEntry[]> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return [];
  try {
    const arr = JSON.parse(decodeURIComponent(raw));
    return Array.isArray(arr) ? arr.filter((e) => Number.isFinite(e?.v) && Number.isFinite(e?.q)).map((e) => ({ v: e.v, q: e.q, s: e.s !== false })) : [];
  } catch {
    return [];
  }
}

export async function writeGuestCart(entries: GuestEntry[]) {
  const c = await cookies();
  if (entries.length === 0) c.delete(COOKIE);
  else c.set(COOKIE, encodeURIComponent(JSON.stringify(entries)), { path: "/", sameSite: "lax", maxAge: 30 * 86400, httpOnly: true });
}

/** 최신순(나중에 담은 것 먼저) */
export function newestFirst(entries: GuestEntry[]): GuestEntry[] {
  return [...entries].reverse();
}

export function guestAdd(entries: GuestEntry[], vendorItemId: number, quantity: number, max: number): GuestEntry[] {
  const old = entries.find((e) => e.v === vendorItemId);
  const rest = entries.filter((e) => e.v !== vendorItemId);
  const q = Math.min(max, Math.max(1, (old?.q ?? 0) + quantity));
  if (!old && rest.length >= GUEST_MAX_LINES) rest.shift(); // 가장 오래된 것 하나를 밀어낸다
  return [...rest, { v: vendorItemId, q, s: true }];
}
