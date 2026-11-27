import "server-only";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { num } from "./format";

/**
 * 알림 (Java NotificationService). 사이트 안 알림함 + 모의 이메일(mock_email에 기록만).
 * 배송 알림은 끌 수 있고, 혜택·찜 알림 이메일은 마케팅 수신 동의까지 한 회원에게만.
 */
export const NOTIFICATION_TYPES = ["ORDER", "DELIVERY", "CLAIM", "BENEFIT", "PRICE_DROP", "RESTOCK"] as const;
export type NotificationType = string;

async function email(db: Db, memberId: number, type: string, title: string, body: string | null, link: string | null) {
  const marketing = type === "BENEFIT" || type === "PRICE_DROP" || type === "RESTOCK";
  const subject = "[YangPang] " + (title.length > 180 ? title.slice(0, 180) : title);
  const text = body == null ? "" : body.length > 1900 ? body.slice(0, 1900) : body;
  await db`insert into mock_email(member_id, to_email, category, subject, body, link, created_at)
    select m.id, m.email, ${type}, ${subject}, ${text}, ${link}, ${await now()} from member m
    where m.id = ${memberId} and m.email_notify and (${!marketing} or m.marketing_agreed)`;
}

export async function notify(memberId: number, type: string, title: string, body: string | null, link: string | null, imageUrl: string | null, db: Db = sql) {
  if (type === "DELIVERY") {
    const on = await db`select notify_delivery from member where id = ${memberId}`;
    if (on.length > 0 && !on[0].notify_delivery) return;
  }
  await db`insert into notification(member_id, type, title, body, link, image_url, created_at)
    values (${memberId}, ${type}, ${title.slice(0, 100)}, ${body ? body.slice(0, 300) : null}, ${link}, ${imageUrl}, ${await now()})`;
  await email(db, memberId, type, title, body, link);
}

export async function unreadCount(memberId: number): Promise<number> {
  return (await sql`select count(*)::int n from notification where member_id = ${memberId} and read_at is null`)[0].n;
}

export async function markAllRead(memberId: number) {
  return (await sql`update notification set read_at = ${await now()} where member_id = ${memberId} and read_at is null`).count;
}

export async function markRead(memberId: number, id: number) {
  await sql`update notification set read_at = ${await now()} where id = ${id} and member_id = ${memberId} and read_at is null`;
}

export async function deleteNotification(memberId: number, id: number) {
  await sql`delete from notification where id = ${id} and member_id = ${memberId}`;
}

export async function notificationPreferences(memberId: number) {
  const r = (await sql`select notify_delivery, notify_wish, email_notify, marketing_agreed from member where id = ${memberId}`)[0];
  return { delivery: r.notify_delivery as boolean, wish: r.notify_wish as boolean, email: r.email_notify as boolean, marketing: r.marketing_agreed as boolean };
}

export async function setNotificationPreferences(memberId: number, delivery: boolean, wish: boolean, emailOn: boolean) {
  await sql`update member set notify_delivery = ${delivery}, notify_wish = ${wish}, email_notify = ${emailOn} where id = ${memberId}`;
}

/** 찜 상품 감시: 대표가가 1% 이상 내려가면 가격 인하, 품절이었다가 다시 팔리면 재입고 알림 */
export async function scanWishlist(): Promise<number> {
  const t = await now();
  const hits = await sql`select w.member_id, p.id, p.name, coalesce(w.notified_price, p.rep_sale_price) as old_price, p.rep_sale_price as new_price,
      (w.was_sold_out and not p.sold_out) as restock, m.notify_wish
    from wishlist w join product p on p.id = w.product_id join member m on m.id = w.member_id
    where p.status = 'ON_SALE' and p.rep_sale_price is not null and (
      (w.was_sold_out and not p.sold_out)
      or (not p.sold_out and w.notified_price is not null and p.rep_sale_price <= w.notified_price * (1 - 0.01)))`;
  let made = 0;
  for (const h of hits) {
    if (!h.notify_wish) continue;
    const link = `/products/${h.id}`;
    const image = `/images/products/${h.id}/1.svg`;
    let title: string, body: string, type: string;
    if (h.restock) {
      type = "RESTOCK";
      title = "찜한 상품이 다시 입고됐어요";
      body = `${h.name} · ${num(h.new_price)}원`;
    } else {
      type = "PRICE_DROP";
      title = `찜한 상품 가격이 ${Math.round((100 * (h.old_price - h.new_price)) / h.old_price)}% 내렸어요`;
      body = `${h.name} · ${num(h.old_price)}원 → ${num(h.new_price)}원`;
    }
    await sql`insert into notification(member_id, type, title, body, link, image_url, created_at)
      values (${h.member_id}, ${type}, ${title}, ${body.slice(0, 300)}, ${link}, ${image}, ${t})`;
    await email(sql, h.member_id, type, title, body, link);
    made++;
  }
  await sql`update wishlist w set notified_price = case when p.sold_out then w.notified_price else p.rep_sale_price end, was_sold_out = p.sold_out
    from product p where p.id = w.product_id and p.rep_sale_price is not null and (
      w.was_sold_out <> p.sold_out or w.notified_price is null
      or (not p.sold_out and p.rep_sale_price <= w.notified_price * (1 - 0.01))
      or (not p.sold_out and p.rep_sale_price > w.notified_price))`;
  return made;
}
