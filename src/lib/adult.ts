import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { kstDate } from "./kst";
import { BusinessError } from "./flash";

/** 성인 인증 (Java AdultVerificationService). 만 19세 이상, 1년 유효 */
export const ADULT_AGE = 19;

/** 만 나이 ('YYYY-MM-DD' 두 개) */
export function age(birth: string, today: string): number {
  let a = +today.slice(0, 4) - +birth.slice(0, 4);
  if (today.slice(5) < birth.slice(5)) a--;
  return a;
}

export async function birthDateOf(memberId: number): Promise<string | null> {
  return ((await sql`select birth_date from member where id = ${memberId}`)[0]?.birth_date as string | null) ?? null;
}

/** 휴대폰 인증을 마친 뒤 호출. 만 19세 미만이면 예외 */
export async function verifyAdult(memberId: number, birth: string) {
  const t = await now();
  const today = kstDate(t);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(birth) && !Number.isNaN(Date.parse(birth + "T00:00:00Z"))
    && new Date(birth + "T00:00:00Z").toISOString().slice(0, 10) === birth;
  if (!valid) throw new BusinessError("생년월일을 확인해 주세요");
  const minBirth = String(+today.slice(0, 4) - 120) + today.slice(4);
  if (birth > today || birth < minBirth) throw new BusinessError("생년월일을 확인해 주세요");
  if (age(birth, today) < ADULT_AGE) throw new BusinessError("만 19세 이상만 성인 인증을 할 수 있어요");
  await sql`update member set adult_verified_at = ${t}, birth_date = coalesce(birth_date, ${birth}) where id = ${memberId}`;
}

export function maskPhone(p: string | null | undefined): string {
  const d = (p ?? "").replace(/\D/g, "");
  return d.length < 8 ? (p ?? "") : `${d.slice(0, 3)}-****-${d.slice(-4)}`;
}
