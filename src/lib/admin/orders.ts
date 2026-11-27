import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { atKst, kstDate } from "../kst";
import { STATUS_FILTERS, type OrderWithItems } from "../my-orders";
import { advanceClaim } from "../claims";
import { BusinessError } from "../flash";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/** 관리자 대시보드 (Java AdminController) */
export async function dashboardStats() {
  const todayStart = atKst(kstDate(await now()));
  const [r] = await sql`select
      (select count(*) from member)::int members,
      (select count(*) from product)::int products,
      (select count(*) from orders where ordered_at >= ${todayStart})::int orders_today,
      (select coalesce(sum(paid_amount), 0) from orders where ordered_at >= ${todayStart}
         and status not in ('PENDING_PAYMENT', 'CANCELED', 'PAYMENT_FAILED'))::bigint sales_today,
      (select count(*) from orders where status = 'PENDING_PAYMENT')::int pending_payments,
      (select count(*) from orders where status = 'PAID')::int to_ship`;
  return {
    members: r.members as number,
    products: r.products as number,
    ordersToday: r.orders_today as number,
    salesToday: r.sales_today as number,
    pendingPayments: r.pending_payments as number,
    toShip: r.to_ship as number,
  };
}

/** Java Order.title(): 첫 상품 외 n건 */
export function orderTitle(items: { product_name: string }[]): string {
  if (items.length === 0) return "";
  return items.length === 1 ? items[0].product_name : `${items[0].product_name} 외 ${items.length - 1}건`;
}

/** 관리자 주문 목록: 상태 + 주문번호·받는 분 검색 (Java OrderRepository.adminSearch, 30개씩) */
export async function adminOrders(statusKey: string, q: string, page: number) {
  const size = 30;
  const statuses = (STATUS_FILTERS.find(([k]) => k === statusKey) ?? STATUS_FILTERS[0])[2];
  const st = statuses ? sql`and status in ${sql(statuses)}` : sql``;
  const kw = q === "" ? sql`` : sql`and (order_no like ${"%" + q + "%"} or recipient like ${"%" + q + "%"})`;
  const [rows, count] = await Promise.all([
    sql`select * from orders where true ${st} ${kw} order by ordered_at desc offset ${page * size} limit ${size}`,
    sql`select count(*)::int n from orders where true ${st} ${kw}`,
  ]);
  const ids = rows.map((o) => o.id as number);
  const items = ids.length === 0 ? [] : await sql`select order_id, product_name from order_item where order_id in ${sql(ids)} order by id`;
  const orders = rows.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })) as unknown as OrderWithItems[];
  const total = count[0].n as number;
  return { orders, total, totalPages: Math.ceil(total / size) };
}

/** 관리자 주문 상세 (회원 구분 없이) */
export async function adminOrderDetail(orderNo: string) {
  const o = (await sql`select * from orders where order_no = ${orderNo}`)[0];
  if (!o) return null;
  const [items, payment, events] = await Promise.all([
    sql`select * from order_item where order_id = ${o.id} order by id`,
    sql`select * from mock_payment where order_id = ${o.id} order by id desc limit 1`.then((r) => r[0] ?? null),
    sql`select * from order_event where order_id = ${o.id} order by created_at asc, id asc`,
  ]);
  return { order: { ...o, items } as unknown as OrderWithItems, payment, events };
}

// ------------------------------------------------------------------ 클레임 (Java AdminClaimController)

export const ONGOING_CLAIM = ["REQUESTED", "PICKING_UP", "PICKED_UP"];

export async function adminClaims(all: boolean, page: number) {
  const size = 30;
  const st = all ? sql`` : sql`where c.status in ${sql(ONGOING_CLAIM)}`;
  const [rows, count] = await Promise.all([
    sql`select c.*, o.order_no from claim c left join orders o on o.id = c.order_id ${st}
        order by c.requested_at desc offset ${page * size} limit ${size}`,
    sql`select count(*)::int n from claim c ${st}`,
  ]);
  const ids = rows.map((c) => c.id as number);
  const items = ids.length === 0 ? [] : await sql`select ci.claim_id, oi.product_name from claim_item ci join order_item oi on oi.id = ci.order_item_id
      where ci.claim_id in ${sql(ids)} order by ci.id`;
  const total = count[0].n as number;
  return {
    claims: rows.map((c): Row & { products: string[] } => ({ ...c, products: items.filter((i) => i.claim_id === c.id).map((i) => i.product_name as string) })),
    total,
    totalPages: Math.ceil(total / size),
  };
}

/** 운영자가 다음 단계로 강제 진행 (Java ClaimService.advance). 진행했으면 true */
export async function adminAdvanceClaim(claimNo: string): Promise<boolean> {
  const c = (await sql`select id, status from claim where claim_no = ${claimNo}`)[0];
  if (!c) throw new BusinessError("신청을 찾을 수 없어요");
  return advanceClaim(c.id, c.status, await now());
}
