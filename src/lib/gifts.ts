import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { arrivalDate, type Region } from "./delivery";
import { notify } from "./notifications";
import { cancelBySystem } from "./claims";

/** 주소 → 배송 권역 (Java RegionResolver) */
export function resolveRegion(address1: string | null | undefined): Region {
  if (!address1) return "LOCAL";
  const a = address1.trim();
  if (["제주", "울릉", "백령", "연평", "흑산", "독도"].some((x) => a.includes(x))) return "REMOTE";
  if (["서울", "경기", "인천"].some((x) => a.startsWith(x))) return "METRO";
  return "LOCAL";
}

export const GIFT_STATUS_LABEL: Record<string, string> = { WAITING: "배송지 입력 대기", ACCEPTED: "배송지 입력 완료", EXPIRED: "기한 만료 · 자동 취소", CANCELED: "주문 취소" };

export function maskedGiftPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.length < 8 ? phone : `${d.slice(0, 3)}-****-${d.slice(-4)}`;
}

/** 선물 링크 화면 (Java GiftService.View) */
export async function giftView(token: string) {
  if (!token || token.length > 40) return null;
  const g = (await sql`select * from gift where token = ${token}`)[0];
  if (!g) return null;
  const o = (await sql`select * from orders where id = ${g.order_id}`)[0];
  const items = await sql`select * from order_item where order_id = ${o.id} order by id`;
  const waiting = g.status === "WAITING";
  return {
    gift: g,
    order: o,
    items,
    acceptable: waiting && o.gift_waiting && o.status === "PAID",
    unpaid: waiting && o.status === "PENDING_PAYMENT",
    canceled: g.status === "EXPIRED" || g.status === "CANCELED" || o.status === "CANCELED" || o.status === "PAYMENT_FAILED",
  };
}

export type Destination = { zipcode: string; address1: string; address2: string | null; entranceType: string; entranceNote: string | null; requestNote: string | null };

const blank = (s: string | null | undefined) => (s == null || !s.trim() ? null : s.trim());
const limit = (s: string | null, max: number) => (s == null || s.length <= max ? s : s.slice(0, max));

/** 받는 분이 배송지를 입력 → 그때부터 발주 확인·출고 진행, 도착 예정일도 받는 분 지역으로 다시 계산 */
export async function acceptGift(token: string, d: Destination) {
  const v = await giftView(token);
  if (!v) throw new BusinessError("선물 링크를 찾을 수 없어요");
  if (v.canceled) throw new BusinessError("취소된 선물이에요");
  if (v.unpaid) throw new BusinessError("보내는 분의 결제가 끝나면 배송지를 입력할 수 있어요");
  if (!v.acceptable) throw new BusinessError("이미 배송지를 입력한 선물이에요");
  const zipcode = (d.zipcode ?? "").trim();
  if (!/^\d{5}$/.test(zipcode)) throw new BusinessError("우편번호는 숫자 5자리예요");
  const address1 = (d.address1 ?? "").trim();
  if (!address1 || address1.length > 200) throw new BusinessError("주소를 입력해 주세요");
  const address2 = blank(d.address2);
  if (address2 && address2.length > 200) throw new BusinessError("상세 주소는 200자까지 쓸 수 있어요");
  const entrance = ["FREE", "PASSWORD", "CALL", "ETC"].includes(d.entranceType) ? d.entranceType : "FREE";
  const entranceNote = entrance === "FREE" ? null : limit(blank(d.entranceNote), 100);
  const region = resolveRegion(address1);
  const t = await now();
  await sql.begin(async (tx) => {
    await tx`update orders set zipcode = ${zipcode}, address1 = ${address1}, address2 = ${address2}, region = ${region}, entrance_type = ${entrance},
      entrance_note = ${entranceNote}, request_note = ${limit(blank(d.requestNote), 100)}, gift_waiting = false where id = ${v.order.id}`;
    for (const i of v.items) {
      if (i.status !== "PAID") continue;
      await tx`update order_item set promised_date = ${arrivalDate(i.delivery_type, region, t)}, status_changed_at = ${t} where id = ${i.id}`;
    }
    await tx`update gift set status = 'ACCEPTED', accepted_at = ${t} where id = ${v.gift.id}`;
    await tx`insert into order_event(order_id, from_status, to_status, actor, note, created_at)
      values (${v.order.id}, ${v.order.status}, ${v.order.status}, 'RECIPIENT', '선물 받는 분이 배송지 입력', ${t})`;
    const title = v.items.length <= 1 ? (v.items[0]?.product_name ?? "") : `${v.items[0].product_name} 외 ${v.items.length - 1}건`;
    await notify(v.order.member_id, "DELIVERY", "선물 받는 분이 배송지를 입력했어요", `${v.gift.recipient_name}님께 ${title} 배송을 준비할게요`,
      `/my/orders/${v.order.order_no}`, v.items[0]?.image_url ?? null, tx);
  });
}

/** 시뮬레이터: 기한(결제 후 5일)이 지나도록 배송지를 받지 못한 선물은 자동 취소·전액 환불(모의) */
export async function expireGiftsDue(): Promise<number> {
  await sql`update gift g set status = 'CANCELED' from orders o where o.id = g.order_id and g.status = 'WAITING' and o.status in ('CANCELED', 'PAYMENT_FAILED')`;
  const t = await now();
  let n = 0;
  for (const g of await sql`select * from gift where status = 'WAITING' and expires_at < ${t}`) {
    const o = (await sql`select status, gift_waiting from orders where id = ${g.order_id}`)[0];
    if (o.status === "PENDING_PAYMENT") continue; // 입금 대기는 입금 기한 처리에 맡긴다
    if (!o.gift_waiting) {
      await sql`update gift set status = 'ACCEPTED', accepted_at = ${t} where id = ${g.id}`;
      continue;
    }
    if (await cancelBySystem(g.order_id, "선물 받는 분이 5일 안에 배송지를 입력하지 않아 자동 취소")) n++;
    await sql`update gift set status = 'EXPIRED' where id = ${g.id}`;
  }
  return n;
}
