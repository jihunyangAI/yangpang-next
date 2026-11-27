import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { policies } from "../policy";
import { advanceItem, cancelUnpaid, confirmDeposit } from "../orders";
import { earnCashOnce, expireCashDue } from "../cash";
import { rotateDealsIfNeeded } from "../deals";
import { scanWishlist } from "../notifications";
import { recomputeRanking } from "../ranking";
import { recomputeCoViews, simulateBrowsing } from "../reco";
import { settlePartners } from "../partners";
import { isDelayed, isDue, nextDueAt, type TimelineItem } from "./timeline";
import { advanceClaims } from "../claims";
import { processMembershipsDue } from "../membership";
import { runSubscriptionsDue } from "../subscriptions";
import { expireGiftsDue } from "../gifts";
import { issueTaxInvoicesDue } from "../biz";
import { settleDue, recomputeSellerScoresIfStale } from "../settlement";

/**
 * 시뮬레이터 한 번 돌리기 (Java DeliverySimulator.tick).
 * 1) 결제하지 않은 주문 정리 2) 가상계좌 입금(일부)·기한 초과 취소 3) 배송 단계 진행·자동 구매확정
 * 4) 반품·교환 진행 5) 멤버십 갱신 6) 특가 교체 7) 찜 알림 8) 랭킹·추천 9) 파트너스·정기배송·선물·세금계산서·정산 10) 캐시 소멸
 */
const DEPOSIT_DELAY_MS = 2 * 3600_000;
const BATCH = 300;

/** 실제 시간 기준 "마지막 실행" (서버리스라 메모리 대신 DB) — interval마다 한 번 */
async function every(name: string, intervalMs: number): Promise<boolean> {
  const r = await sql`insert into sim_job(name, last_at) values (${name}, now())
    on conflict (name) do update set last_at = now()
    where sim_job.last_at < now() - make_interval(secs => ${intervalMs / 1000})
    returning name`;
  return r.length > 0;
}

/** 시뮬레이션 시각 기준 1시간에 한 번 (캐시 소멸) */
async function everySimHour(name: string, t: Date): Promise<boolean> {
  const hour = new Date(Math.floor(t.getTime() / 3600_000) * 3600_000);
  const r = await sql`insert into sim_job(name, last_at) values (${name}, ${hour})
    on conflict (name) do update set last_at = ${hour} where sim_job.last_at <> ${hour} returning name`;
  return r.length > 0;
}

export type TickResult = { expired: number; deposited: number; depositExpired: number; advanced: number; claims: number };

export async function tick(): Promise<TickResult> {
  const t = await now();
  const pol = await policies();
  let expired = 0,
    deposited = 0,
    depositExpired = 0,
    advanced = 0;

  const unpaid = await sql`select id from orders where status = 'PENDING_PAYMENT'
    and not exists (select 1 from mock_payment p where p.order_id = orders.id)
    and ordered_at < ${new Date(t.getTime() - pol.PAYMENT_TIMEOUT_MINUTES * 60_000)} limit ${BATCH}`;
  for (const o of unpaid) if (await cancelUnpaid(o.id, `결제 시간 초과 (${pol.PAYMENT_TIMEOUT_MINUTES}분) · 재고 복구`)) expired++;

  // 가상계좌: 10명 중 7명은 발급 2시간 뒤 입금, 나머지는 기한(24시간) 지나면 취소
  const awaiting = await sql`select o.id, o.order_no, p.created_at, p.deposit_deadline from orders o
    join lateral (select * from mock_payment where order_id = o.id order by id desc limit 1) p on true
    where o.status = 'PENDING_PAYMENT' and exists (select 1 from mock_payment x where x.order_id = o.id and x.status = 'PENDING')`;
  for (const o of awaiting) {
    const willPay = o.id % 10 < 7;
    if (willPay && t.getTime() >= new Date(o.created_at).getTime() + DEPOSIT_DELAY_MS) {
      await confirmDeposit(o.order_no, "SYSTEM");
      deposited++;
    } else if (!willPay && o.deposit_deadline && t > new Date(o.deposit_deadline)) {
      if (await cancelUnpaid(o.id, "입금 기한 초과 · 재고 복구")) depositExpired++;
    }
  }

  // 한 번에 여러 단계가 밀려 있으면(빨리 감기) 따라잡을 때까지 반복. 각 단계는 원래 일어났어야 할 시각으로 기록
  for (let round = 0; round < 6; round++) {
    const moved = await advanceDueItems(t, pol.DELAY_COMPENSATION_CASH);
    advanced += moved;
    if (moved === 0) break;
  }

  const claims = await advanceClaims(t);
  if (claims > 0) advanced += await advanceDueItems(t, pol.DELAY_COMPENSATION_CASH); // 교환 재출고 배송도 이어서

  await processMembershipsDue();
  await rotateDealsIfNeeded(false);
  await scanWishlist();
  if (await every("ranking", 10 * 60_000)) await recomputeRanking();
  if (Math.random() < 0.3) await simulateBrowsing();
  if (await every("co_view", 30 * 60_000)) await recomputeCoViews();
  await settlePartners();
  await runSubscriptionsDue();
  await expireGiftsDue();
  await issueTaxInvoicesDue();
  await settleDue();
  await recomputeSellerScoresIfStale();
  if (await everySimHour("cash_expiry", t)) await expireCashDue();

  return { expired, deposited, depositExpired, advanced, claims };
}

async function advanceDueItems(t: Date, delayCash: number): Promise<number> {
  const rows = await sql`select oi.id, oi.status, oi.status_changed_at, oi.delivery_type, oi.promised_date, oi.delivered_at,
      oi.order_id, o.member_id
    from order_item oi join orders o on o.id = oi.order_id
    where oi.status in ('PAID','PREPARING','SHIPPED','IN_TRANSIT','DELIVERED')
      and not (o.gift_waiting and oi.status = 'PAID')
    order by oi.status_changed_at asc, oi.id asc limit ${BATCH}`;
  let moved = 0;
  for (const r of rows) {
    const item: TimelineItem = {
      id: r.id,
      status: r.status,
      statusChangedAt: new Date(r.status_changed_at),
      deliveryType: r.delivery_type,
      promisedDate: r.promised_date,
      deliveredAt: r.delivered_at ? new Date(r.delivered_at) : null,
    };
    if (!isDue(item, t)) continue;
    const seller = r.delivery_type === "SELLER";
    const install = r.delivery_type === "INSTALL";
    const delayed = !install && isDelayed(r.id);
    const actor = (r.status === "PREPARING" || r.status === "PAID") && seller ? "SELLER" : "SYSTEM";
    const note =
      r.status === "PAID"
        ? "발주 확인"
        : r.status === "PREPARING"
          ? "출고 (송장 등록)"
          : r.status === "SHIPPED"
            ? "배송 출발"
            : r.status === "IN_TRANSIT"
              ? install
                ? "방문 설치 완료"
                : delayed
                  ? "배송 완료 (하루 지연)"
                  : "배송 완료 · 문 앞 사진 등록"
              : "자동 구매확정 (배송완료 7일 후)";
    if (await advanceItem(r.id, r.status, actor, note, nextDueAt(item)!)) {
      moved++;
      // 하루 늦게 도착한 상품은 양팡캐시로 보상
      if (r.status === "IN_TRANSIT" && delayed) {
        await earnCashOnce(r.member_id, delayCash, "EARN_DELAY", r.order_id, `배송 지연 보상 · 주문상품 #${r.id}`);
      }
    }
  }
  return moved;
}
