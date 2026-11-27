import "server-only";
import { randomInt } from "node:crypto";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { policies } from "./policy";
import { earnCashOnce } from "./cash";
import { notify } from "./notifications";
import { num } from "./format";
import { KST_OFFSET } from "./kst";

/**
 * 친구초대 (Java InviteService). 회원마다 초대 코드 하나. 초대 링크로 가입하면
 * 초대받은 친구는 가입 즉시, 초대한 회원은 친구가 처음 결제했을 때 양팡캐시를 받는다(모의). 한 달 한도.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export async function inviteCodeFor(memberId: number): Promise<string> {
  const code = (await sql`select invite_code from member where id = ${memberId}`)[0]?.invite_code;
  if (code) return code;
  for (let i = 0; i < 5; i++) {
    const c = newCode();
    const r = await sql`update member set invite_code = ${c} where id = ${memberId} and invite_code is null and not exists (select 1 from member where invite_code = ${c})`;
    if (r.count === 1) return c;
    const cur = (await sql`select invite_code from member where id = ${memberId}`)[0]?.invite_code;
    if (cur) return cur;
  }
  throw new BusinessError("초대 코드를 만들지 못했어요. 다시 시도해 주세요");
}

export async function inviterOf(code: string | null | undefined): Promise<number | null> {
  if (!code || !code.trim()) return null;
  return (await sql`select id from member where invite_code = ${code.trim().toUpperCase()}`)[0]?.id ?? null;
}

/** 가입 직후: 초대 관계 기록 + 초대받은 친구 보상 */
export async function joined(inviteeId: number, inviterId: number | null, db: Db = sql) {
  if (inviterId == null || inviterId === inviteeId) return;
  const reward = (await policies()).INVITE_REWARD_CASH;
  await db`update member set invited_by = ${inviterId} where id = ${inviteeId} and invited_by is null`;
  await db`insert into invite_reward(inviter_id, invitee_id, invitee_reward, created_at) values (${inviterId}, ${inviteeId}, ${reward}, ${await now()})
    on conflict (invitee_id) do nothing`;
  await earnCashOnce(inviteeId, reward, "EARN_EVENT", null, "친구 초대로 가입한 혜택", db);
}

/** 결제 완료 후속: 초대받은 회원의 첫 결제면 초대한 회원에게 보상 (한 달 한도) */
export async function firstPaid(memberId: number, db: Db = sql) {
  const pending = await db`select id, inviter_id from invite_reward where invitee_id = ${memberId} and status = 'PENDING' for update`;
  if (pending.length === 0) return;
  const { id, inviter_id: inviter } = pending[0];
  const t = await now();
  const k = new Date(t.getTime() + KST_OFFSET);
  const monthStart = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1) - KST_OFFSET);
  const pol = await policies();
  const done = (await db`select count(*)::int n from invite_reward where inviter_id = ${inviter} and status = 'REWARDED' and rewarded_at >= ${monthStart}`)[0].n;
  if (done >= pol.INVITE_MONTHLY_LIMIT) {
    await db`update invite_reward set status = 'LIMITED', rewarded_at = ${t} where id = ${id}`;
    return;
  }
  const reward = pol.INVITE_REWARD_CASH;
  await db`update invite_reward set status = 'REWARDED', inviter_reward = ${reward}, rewarded_at = ${t} where id = ${id}`;
  await earnCashOnce(inviter, reward, "EARN_EVENT", null, `친구 초대 보상 #${id}`, db);
  await notify(inviter, "BENEFIT", "초대한 친구가 첫 주문을 했어요", `${num(reward)}원 양팡캐시를 적립했어요 (모의)`, "/my/invite", null, db);
}

export async function invitedList(inviterId: number) {
  const rows = await sql`select m.name, m.created_at, r.status, r.inviter_reward from invite_reward r join member m on m.id = r.invitee_id
    where r.inviter_id = ${inviterId} order by r.created_at desc limit 50`;
  return rows.map((r) => ({
    maskedName: !r.name || r.name.length < 2 ? "*" : r.name[0] + "*".repeat(r.name.length - 1),
    joinedAt: r.created_at as Date,
    status: r.status as string,
    statusLabel: r.status === "REWARDED" ? "첫 결제 완료 · 적립됨" : r.status === "LIMITED" ? "첫 결제 완료 · 월 한도 초과" : "첫 결제 전",
    inviterReward: r.inviter_reward as number,
  }));
}
