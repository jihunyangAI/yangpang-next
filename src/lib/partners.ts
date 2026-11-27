import "server-only";
import { randomInt } from "node:crypto";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { policy } from "./policy";
import { KST_OFFSET } from "./kst";

/**
 * 양팡 파트너스 (Java PartnersService, 연구용 모의 — 실제 지급 없음).
 * 회원이 상품 공유 링크를 만들고, 그 링크로 들어온 다른 회원이 24시간 안에 주문하면 주문 상품 금액의 3%(관리자 설정)를 예정 실적으로.
 * 주문 상품이 모두 끝나면 구매확정된 금액 기준으로 확정, 하나도 없으면 취소.
 */
export const COOKIE_HOURS = 24;
const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function rate(): Promise<number> {
  return (await policy("PARTNERS_RATE_PERCENT")) / 100;
}

function randomCode(len: number) {
  let s = "";
  for (let i = 0; i < len; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

/** 내 링크 (이미 있으면 그대로) */
export async function linkCode(memberId: number, productId: number): Promise<string> {
  const exists = await sql`select 1 from product where id = ${productId} and status <> 'DELETED'`;
  if (exists.length === 0) throw new BusinessError("상품이 없어요");
  const find = async () => (await sql`select code from affiliate_link where member_id = ${memberId} and product_id = ${productId}`)[0]?.code as string | undefined;
  let found = await find();
  if (found) return found;
  const t = await now();
  for (let i = 0; i < 5; i++) {
    const code = randomCode(8);
    const r = await sql`insert into affiliate_link(member_id, product_id, code, created_at) values (${memberId}, ${productId}, ${code}, ${t}) on conflict do nothing`;
    if (r.count > 0) return code;
    found = await find();
    if (found) return found;
  }
  throw new Error("링크 코드를 만들지 못했어요");
}

/** 링크 방문: 클릭 수 +1, 이동할 상품 id */
export async function visitLink(code: string): Promise<number | null> {
  if (!/^[A-Za-z0-9]{4,12}$/.test(code)) return null;
  const r = await sql`update affiliate_link set clicks = clicks + 1 where code = ${code} returning product_id`;
  return r[0]?.product_id ?? null;
}

/** 주문 생성 시: 파트너스 쿠키가 있으면 주문에 연결 (자기 링크로 산 것은 제외) */
export async function tagOrder(db: Db, orderId: number, buyerId: number, code: string | null | undefined) {
  if (!code || !code.trim()) return;
  await db`update orders set affiliate_link_id = l.id from affiliate_link l where orders.id = ${orderId} and l.code = ${code} and l.member_id <> ${buyerId}`;
}

/** 결제 완료 시: 연결된 파트너스 링크가 있으면 예정 실적 */
export async function onPaid(db: Db, orderId: number) {
  await db`insert into affiliate_earning(link_id, order_id, base_amount, amount, status, created_at)
    select o.affiliate_link_id, o.id, s.base, floor(s.base * ${await rate()}), 'PENDING', ${await now()}
    from orders o cross join lateral (select coalesce(sum(line_amount - discount_amount), 0) as base from order_item where order_id = o.id) s
    where o.id = ${orderId} and o.affiliate_link_id is not null
    on conflict (order_id) do nothing`;
}

/** 시뮬레이터: 주문 상품이 모두 끝난 예정 실적을 확정·취소 */
export async function settlePartners(): Promise<number> {
  const r = await sql`update affiliate_earning e set
      base_amount = x.confirmed, amount = floor(x.confirmed * ${await rate()}),
      status = case when x.confirmed > 0 then 'CONFIRMED' else 'CANCELED' end, decided_at = ${await now()}
    from (select oi.order_id,
            sum(case when oi.status = 'CONFIRMED' then oi.line_amount - oi.discount_amount else 0 end) as confirmed,
            bool_and(oi.status in ('CONFIRMED', 'RETURNED', 'CANCELED', 'PAYMENT_FAILED')) as ended
          from order_item oi group by oi.order_id) x
    where e.status = 'PENDING' and x.order_id = e.order_id and x.ended`;
  return r.count;
}

export async function partnerLinks(memberId: number) {
  return (
    await sql`select l.id, l.product_id, p.name, l.code, l.clicks, count(e.id)::int as orders,
        coalesce(sum(e.amount) filter (where e.status = 'PENDING'), 0)::bigint as pending,
        coalesce(sum(e.amount) filter (where e.status = 'CONFIRMED'), 0)::bigint as confirmed, l.created_at
      from affiliate_link l join product p on p.id = l.product_id left join affiliate_earning e on e.link_id = l.id
      where l.member_id = ${memberId} group by l.id, p.name order by l.created_at desc`
  ).map((r) => ({
    id: r.id as number,
    productId: r.product_id as number,
    productName: r.name as string,
    code: r.code as string,
    clicks: r.clicks as number,
    orders: r.orders as number,
    pending: r.pending as number,
    confirmed: r.confirmed as number,
    createdAt: r.created_at as Date,
  }));
}

export async function partnerSummary(memberId: number) {
  const t = await now();
  const k = new Date(t.getTime() + KST_OFFSET);
  const monthStart = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1) - KST_OFFSET);
  const r = (
    await sql`select coalesce((select sum(clicks) from affiliate_link where member_id = ${memberId}), 0)::bigint as clicks,
        count(e.id) filter (where e.status <> 'CANCELED')::int as orders,
        coalesce(sum(e.amount) filter (where e.status = 'PENDING'), 0)::bigint as pending,
        coalesce(sum(e.amount) filter (where e.status = 'CONFIRMED' and e.decided_at >= ${monthStart}), 0)::bigint as month,
        coalesce(sum(e.amount) filter (where e.status = 'CONFIRMED'), 0)::bigint as total
      from affiliate_earning e join affiliate_link l on l.id = e.link_id where l.member_id = ${memberId}`
  )[0];
  return { clicks: r.clicks as number, orders: r.orders as number, pending: r.pending as number, confirmedThisMonth: r.month as number, confirmedTotal: r.total as number };
}
