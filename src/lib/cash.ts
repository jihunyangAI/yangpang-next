import "server-only";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { notify } from "./notifications";
import { num } from "./format";

/**
 * 양팡캐시 (Java CashService, CashExpiry).
 * 적립분은 1년 유효. 쓴 금액은 유효기간이 먼저 끝나는 적립분부터 차감한 것으로 본다(선입선출).
 */
export const CASH_TYPES = {
  EARN_PURCHASE: "구매 적립",
  EARN_REVIEW: "리뷰 적립",
  EARN_DELAY: "배송 지연 보상",
  EARN_EVENT: "이벤트 적립",
  USE: "주문 사용",
  USE_CANCEL: "사용 취소",
  REFUND: "환불",
  EXPIRE: "유효기간 만료",
} as const;
export type CashType = keyof typeof CASH_TYPES;

export const REVIEW_TEXT_CASH = 50;
export const REVIEW_PHOTO_CASH = 100;
const VALIDITY_MS = 365 * 86_400_000;

export async function cashBalance(memberId: number, db: Db = sql): Promise<number> {
  return Number((await db`select coalesce(sum(amount), 0)::bigint as b from cash_ledger where member_id = ${memberId}`)[0].b);
}

async function insert(db: Db, memberId: number, amount: number, type: CashType, orderId: number | null, description: string, expires: boolean) {
  const t = await now();
  await db`insert into cash_ledger(member_id, amount, entry_type, order_id, description, expires_at, created_at)
    values (${memberId}, ${amount}, ${type}, ${orderId}, ${description}, ${expires ? new Date(t.getTime() + VALIDITY_MS) : null}, ${t})`;
}

export async function earnCash(memberId: number, amount: number, type: CashType, orderId: number | null, description: string, db: Db = sql) {
  if (amount <= 0) return;
  await insert(db, memberId, amount, type, orderId, description, true);
}

/** 같은 일로 두 번 적립하지 않도록 (예: 배송 지연 보상은 주문 상품당 한 번) */
export async function earnCashOnce(memberId: number, amount: number, type: CashType, orderId: number | null, description: string, db: Db = sql) {
  const exists = await db`select 1 from cash_ledger where member_id = ${memberId} and entry_type = ${type}
    and order_id is not distinct from ${orderId} and description = ${description}`;
  if (exists.length > 0) return;
  await earnCash(memberId, amount, type, orderId, description, db);
}

export async function useCash(memberId: number, amount: number, orderId: number, db: Db = sql) {
  if (amount <= 0) return;
  if ((await cashBalance(memberId, db)) < amount) throw new BusinessError("양팡캐시 잔액이 부족해요");
  await insert(db, memberId, -amount, "USE", orderId, "주문 결제에 사용", false);
}

/** 사용 취소(결제 실패·입금 전 취소) 또는 환불로 돌려준다 */
export async function giveBackCash(memberId: number, amount: number, type: CashType, orderId: number | null, description: string, db: Db = sql) {
  if (amount <= 0) return;
  await insert(db, memberId, amount, type, orderId, description, true);
}

type Credit = { id: number; amount: number; expiresAt: Date };

function allocateCredits(credits: Credit[], spent: number) {
  const sorted = [...credits].sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime() || a.id - b.id);
  let left = spent;
  return sorted.map((c) => {
    const used = Math.min(left, c.amount);
    left -= used;
    return { credit: c, remaining: c.amount - used };
  });
}

async function credits(memberId: number): Promise<Credit[]> {
  return (await sql`select id, amount, expires_at from cash_ledger where member_id = ${memberId} and amount > 0 and expires_at is not null`).map((r) => ({
    id: r.id,
    amount: r.amount,
    expiresAt: new Date(r.expires_at),
  }));
}

async function spent(memberId: number): Promise<number> {
  return Number((await sql`select coalesce(-sum(amount), 0)::bigint as s from cash_ledger where member_id = ${memberId} and amount < 0`)[0].s);
}

/** 30일 안에 소멸될 금액 (마이양팡 안내) */
export async function cashExpiringSoon(memberId: number): Promise<number> {
  const t = (await now()).getTime();
  return allocateCredits(await credits(memberId), await spent(memberId))
    .filter((r) => r.credit.expiresAt.getTime() > t && r.credit.expiresAt.getTime() <= t + 30 * 86_400_000)
    .reduce((s, r) => s + r.remaining, 0);
}

/** 유효기간이 지난 남은 캐시를 소멸 처리. 소멸시킨 회원 수 */
export async function expireCashDue(): Promise<number> {
  const t = await now();
  const members = (await sql`select distinct member_id from cash_ledger where amount > 0 and expires_at <= ${t}`).map((r) => r.member_id as number);
  let n = 0;
  for (const m of members) {
    const expired = allocateCredits(await credits(m), await spent(m))
      .filter((r) => r.credit.expiresAt.getTime() <= t.getTime())
      .reduce((s, r) => s + r.remaining, 0);
    if (expired <= 0) continue;
    await insert(sql, m, -expired, "EXPIRE", null, "적립 후 1년이 지나 소멸", false);
    await notify(m, "BENEFIT", "양팡캐시가 소멸됐어요", `${num(expired)}원 · 적립 후 1년이 지난 캐시예요`, "/my/cash", null);
    n++;
  }
  return n;
}
