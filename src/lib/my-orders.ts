import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { DAY } from "./kst";

/** 마이양팡 주문 조회 (Java MyOrderService) */
export const PERIODS = [
  ["M3", "3개월", 90],
  ["M6", "6개월", 180],
  ["Y1", "1년", 365],
  ["ALL", "전체", 365 * 20],
] as const;
export const STATUS_FILTERS: [string, string, string[] | null][] = [
  ["ALL", "전체", null],
  ["ONGOING", "진행중", ["PENDING_PAYMENT", "PAID", "PREPARING", "SHIPPED", "IN_TRANSIT"]],
  ["DONE", "배송완료", ["DELIVERED", "CONFIRMED"]],
  ["CANCELED", "취소·반품", ["CANCELED", "PAYMENT_FAILED", "RETURNED", "RETURN_REQUESTED", "RETURN_PICKING_UP", "RETURN_PICKED_UP", "EXCHANGE_REQUESTED", "EXCHANGE_PICKING_UP"]],
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrderItemRow = Record<string, any> & {
  id: number; product_id: number; product_name: string; option_text: string | null; image_url: string | null; quantity: number;
  line_amount: number; status: string; promised_date: string | null; delivered_at: Date | null; delivery_type: string; delivery_photo_url: string | null;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrderWithItems = Record<string, any> & {
  id: number; order_no: string; status: string; ordered_at: Date; items: OrderItemRow[];
};

async function withItems(orders: Record<string, unknown>[]): Promise<OrderWithItems[]> {
  if (orders.length === 0) return [];
  const items = await sql`select * from order_item where order_id in ${sql(orders.map((o) => o.id as number))} order by id`;
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })) as OrderWithItems[];
}

export async function myOrders(memberId: number, periodKey: string, statusKey: string, page: number, size: number) {
  const days = (PERIODS.find(([k]) => k === periodKey) ?? PERIODS[1])[2];
  const statuses = (STATUS_FILTERS.find(([k]) => k === statusKey) ?? STATUS_FILTERS[0])[2];
  const from = new Date((await now()).getTime() - days * DAY);
  const filter = statuses ? sql`and status in ${sql(statuses)}` : sql``;
  const [rows, count] = await Promise.all([
    sql`select * from orders where member_id = ${memberId} and ordered_at >= ${from} ${filter} order by ordered_at desc offset ${page * size} limit ${size}`,
    sql`select count(*)::int n from orders where member_id = ${memberId} and ordered_at >= ${from} ${filter}`,
  ]);
  return { orders: await withItems(rows), total: count[0].n as number, totalPages: Math.ceil((count[0].n as number) / size), page };
}

export async function myOrderCount(memberId: number, statusKey: string) {
  return (await myOrders(memberId, "M3", statusKey, 0, 1)).total;
}

export async function myOrderDetail(memberId: number, orderNo: string) {
  const o = (await sql`select * from orders where order_no = ${orderNo} and member_id = ${memberId}`)[0];
  if (!o) return null;
  const [order] = await withItems([o]);
  const [payment, events, gift] = await Promise.all([
    sql`select * from mock_payment where order_id = ${o.id} order by id desc limit 1`.then((r) => r[0] ?? null),
    sql`select * from order_event where order_id = ${o.id} order by created_at asc, id asc`,
    sql`select * from gift where order_id = ${o.id}`.then((r) => r[0] ?? null),
  ]);
  return { order, payment, events, gift };
}
