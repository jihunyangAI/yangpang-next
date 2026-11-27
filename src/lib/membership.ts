import "server-only";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { policies } from "./policy";
import { notify } from "./notifications";
import { num } from "./format";

/**
 * 양팡플러스 (Java MembershipService).
 * 첫 가입은 30일 무료 체험, 이후 30일마다 월 회비를 "모의 청구". 해지해도 기간 끝까지 혜택 유지.
 * 혜택 여부는 member.grade(PLUS)로 판단한다 (가입·종료 때 함께 바꿈). 비즈 회원 등급은 건드리지 않는다.
 */
export const PERIOD_MS = 30 * 86_400_000;
export const MEMBERSHIP_STATUS_LABEL: Record<string, string> = { ACTIVE: "이용 중", CANCELED: "해지 예정", ENDED: "해지됨" };

export type Membership = {
  id: number; memberId: number; status: string; monthlyFee: number; startedAt: Date; currentPeriodStart: Date; currentPeriodEnd: Date;
  canceledAt: Date | null; endedAt: Date | null; trialUsed: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toM = (r: any): Membership => ({
  id: r.id, memberId: r.member_id, status: r.status, monthlyFee: r.monthly_fee, startedAt: r.started_at,
  currentPeriodStart: r.current_period_start, currentPeriodEnd: r.current_period_end, canceledAt: r.canceled_at, endedAt: r.ended_at, trialUsed: r.trial_used,
});

export const benefitActive = (m: Membership) => m.status === "ACTIVE" || m.status === "CANCELED";

export async function findMembership(memberId: number): Promise<Membership | null> {
  const r = (await sql`select * from membership where member_id = ${memberId}`)[0];
  return r ? toM(r) : null;
}

async function setGrade(memberId: number, grade: string, db: Db = sql) {
  await db`update member set grade = ${grade}, updated_at = now() where id = ${memberId} and grade <> 'BIZ'`;
}

export async function joinPlus(memberId: number) {
  const t = await now();
  const fee = (await policies()).PLUS_MONTHLY_FEE;
  await sql.begin(async (tx) => {
    const ex = (await tx`select * from membership where member_id = ${memberId} for update`)[0];
    const end = new Date(t.getTime() + PERIOD_MS);
    if (!ex) {
      const m = (await tx`insert into membership(member_id, status, monthly_fee, started_at, current_period_start, current_period_end, trial_used)
        values (${memberId}, 'ACTIVE', ${fee}, ${t}, ${t}, ${end}, true) returning id`)[0];
      await tx`insert into membership_billing(membership_id, amount, kind, period_start, period_end, billed_at) values (${m.id}, 0, 'FREE_TRIAL', ${t}, ${end}, ${t})`;
    } else {
      if (ex.status === "ACTIVE" || ex.status === "CANCELED") throw new BusinessError("이미 양팡플러스 회원이에요");
      await tx`update membership set status = 'ACTIVE', monthly_fee = ${fee}, started_at = ${t}, current_period_start = ${t}, current_period_end = ${end},
        canceled_at = null, ended_at = null where id = ${ex.id}`;
      await tx`insert into membership_billing(membership_id, amount, kind, period_start, period_end, billed_at) values (${ex.id}, ${fee}, 'MONTHLY', ${t}, ${end}, ${t})`;
    }
    await setGrade(memberId, "PLUS", tx);
  });
}

/** 해지 신청 (기간 끝까지 혜택 유지) */
export async function cancelPlus(memberId: number) {
  const m = await findMembership(memberId);
  if (!m) throw new BusinessError("멤버십 정보가 없어요");
  if (m.status !== "ACTIVE") throw new BusinessError("이용 중인 멤버십이 아니에요");
  await sql`update membership set status = 'CANCELED', canceled_at = ${await now()} where id = ${m.id}`;
}

export async function undoCancelPlus(memberId: number) {
  const m = await findMembership(memberId);
  if (!m) throw new BusinessError("멤버십 정보가 없어요");
  if (m.status !== "CANCELED") throw new BusinessError("해지 예정 상태가 아니에요");
  await sql`update membership set status = 'ACTIVE', canceled_at = null where id = ${m.id}`;
}

/** 시뮬레이터: 기간이 끝난 멤버십 갱신(모의 청구) 또는 종료 */
export async function processMembershipsDue(): Promise<number> {
  const t = await now();
  const due = await sql`select * from membership where status <> 'ENDED' and current_period_end <= ${t}`;
  let n = 0;
  for (const row of due) {
    const m = toM(row);
    while (m.status !== "ENDED" && m.currentPeriodEnd <= t) {
      if (m.status === "CANCELED") {
        await sql`update membership set status = 'ENDED', ended_at = ${m.currentPeriodEnd} where id = ${m.id}`;
        m.status = "ENDED";
        await setGrade(m.memberId, "NORMAL");
        await notify(m.memberId, "BENEFIT", "양팡플러스 이용이 끝났어요", "언제든 다시 가입할 수 있어요", "/plus", null);
      } else {
        const billedAt = m.currentPeriodEnd;
        m.currentPeriodStart = m.currentPeriodEnd;
        m.currentPeriodEnd = new Date(m.currentPeriodEnd.getTime() + PERIOD_MS);
        await sql`update membership set current_period_start = ${m.currentPeriodStart}, current_period_end = ${m.currentPeriodEnd} where id = ${m.id}`;
        await sql`insert into membership_billing(membership_id, amount, kind, period_start, period_end, billed_at)
          values (${m.id}, ${m.monthlyFee}, 'MONTHLY', ${m.currentPeriodStart}, ${m.currentPeriodEnd}, ${billedAt})`;
        await notify(m.memberId, "BENEFIT", "양팡플러스가 갱신되었어요", `${num(m.monthlyFee)}원 모의 청구 · 다음 결제일까지 무료배송 혜택이 이어져요`, "/my/plus", null);
      }
    }
    n++;
  }
  return n;
}

/** 이번 기간에 아낀 금액 */
export async function plusSavings(m: Membership) {
  const price = Number((await sql`select coalesce(sum(oi.plus_saving), 0)::bigint s from order_item oi join orders o on o.id = oi.order_id
    where o.member_id = ${m.memberId} and o.ordered_at >= ${m.currentPeriodStart} and oi.status not in ('CANCELED','PAYMENT_FAILED','RETURNED')`)[0].s);
  const shipping = Number((await sql`select coalesce(sum(shipping_saved), 0)::bigint s from orders
    where member_id = ${m.memberId} and ordered_at >= ${m.currentPeriodStart} and status not in ('CANCELED','PAYMENT_FAILED','PENDING_PAYMENT')`)[0].s);
  return { priceSaving: price, shippingSaved: shipping, total: price + shipping };
}

export async function billings(membershipId: number) {
  return (await sql`select * from membership_billing where membership_id = ${membershipId} order by billed_at desc, id desc`).map((b) => ({
    amount: b.amount as number,
    kind: b.kind as string,
    kindLabel: b.kind === "FREE_TRIAL" ? "첫 달 무료" : "월 회비 (모의 청구)",
    periodStart: b.period_start as Date,
    periodEnd: b.period_end as Date,
    billedAt: b.billed_at as Date,
  }));
}
