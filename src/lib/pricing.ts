import "server-only";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { isYangpangLogistics, type DeliveryType } from "./delivery";
import type { ShippingRules } from "./policy";
import { DAY, KST_OFFSET } from "./kst";

// ---------------------------------------------------------------- 오늘의 특가

export type Deal = {
  id: number;
  vendorItemId: number;
  dealPrice: number;
  quantity: number;
  sold: number;
  maxPerOrder: number;
  maxPerMember: number;
  startsAt: Date;
  endsAt: Date;
  source: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toDeal(r: any): Deal {
  return {
    id: r.id,
    vendorItemId: r.vendor_item_id,
    dealPrice: r.deal_price,
    quantity: r.quantity,
    sold: r.sold,
    maxPerOrder: r.max_per_order,
    maxPerMember: r.max_per_member,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    source: r.source,
  };
}

export const dealRemaining = (d: Deal) => Math.max(0, d.quantity - d.sold);
export const dealSoldOut = (d: Deal) => dealRemaining(d) === 0;
export const dealSoldPercent = (d: Deal) => Math.round((100 * d.sold) / d.quantity);

/** 지금 시각이 속한 특가 기간의 시작 (오늘 07:00 KST, 07:00 전이면 어제 07:00) */
export function dealWindowStart(at: Date): Date {
  const kst = at.getTime() + KST_OFFSET;
  const dayStart = Math.floor(kst / DAY) * DAY; // KST 자정 (KST 기준 밀리초)
  const rotate = dayStart + 7 * 3600_000;
  const start = kst < rotate ? rotate - DAY : rotate;
  return new Date(start - KST_OFFSET);
}

/** 판매 오퍼별 진행 중 특가 (같은 오퍼에 둘 이상이면 더 싼 것) */
export async function activeDealsFor(vendorItemIds: number[], db: Db = sql): Promise<Map<number, Deal>> {
  const out = new Map<number, Deal>();
  if (vendorItemIds.length === 0) return out;
  const t = await now();
  const rows = await db`select * from deal where vendor_item_id in ${sql(vendorItemIds)} and starts_at <= ${t} and ends_at > ${t}`;
  for (const r of rows) {
    const d = toDeal(r);
    const old = out.get(d.vendorItemId);
    if (!old || d.dealPrice < old.dealPrice) out.set(d.vendorItemId, d);
  }
  return out;
}

// ---------------------------------------------------------------- 한 개 가격 (Java UnitPrice)

export type Offer = { salePrice: number; plusPrice: number | null; bizPrice: number | null };
export type UnitPrice = { unit: number; base: number; plusSaving: number; deal: Deal | null };

/**
 * 특가(진행 중·남은 수량 있음)와 회원가(플러스·비즈) 중 더 싼 하나만 적용, 둘 다 없으면 판매가.
 * 특가와 회원가는 겹쳐서 할인하지 않는다.
 */
export function unitPrice(vi: Offer, deal: Deal | null | undefined, plusMember: boolean, bizMember = false): UnitPrice {
  const sale = vi.salePrice;
  const dealOk = deal != null && !dealSoldOut(deal) && deal.dealPrice < sale;
  const plusOk = plusMember && vi.plusPrice != null && vi.plusPrice < sale;
  const bizOk = bizMember && vi.bizPrice != null && vi.bizPrice < sale && (!plusOk || vi.bizPrice < vi.plusPrice!);
  if (bizOk && (!dealOk || vi.bizPrice! < deal!.dealPrice)) return { unit: vi.bizPrice!, base: sale, plusSaving: 0, deal: null };
  if (plusOk && (!dealOk || vi.plusPrice! < deal!.dealPrice)) return { unit: vi.plusPrice!, base: sale, plusSaving: sale - vi.plusPrice!, deal: null };
  if (dealOk) return { unit: deal!.dealPrice, base: deal!.dealPrice, plusSaving: 0, deal: deal! };
  return { unit: sale, base: sale, plusSaving: 0, deal: null };
}

// ---------------------------------------------------------------- 배송비 (Java ShippingFeeCalculator)

export type FeeLine = {
  deliveryType: DeliveryType;
  sellerId: number;
  sellerName: string;
  sellerShippingFee: number;
  sellerFreeThreshold: number | null;
  amount: number; // 할인을 모두 적용한 금액
};

export type FeeGroup = { key: string; label: string; yangpangLogistics: boolean; amount: number; fee: number; remainingForFree: number };
export type FeeResult = { groups: FeeGroup[]; totalFee: number };

export const YANGPANG_GROUP = "YANGPANG";
export const GLOBAL_GROUP = "GLOBAL";
export const INSTALL_GROUP = "INSTALL";

export function groupKey(type: string, sellerId: number): string {
  return isYangpangLogistics(type) ? YANGPANG_GROUP : type === "GLOBAL" ? GLOBAL_GROUP : type === "INSTALL" ? INSTALL_GROUP : "SELLER-" + sellerId;
}

export function calculateShipping(lines: FeeLine[], plusMember: boolean, rules: ShippingRules): FeeResult {
  const grouped = new Map<string, FeeLine[]>();
  // 양팡 물류 묶음을 항상 앞에 둔다
  for (const l of lines.filter((l) => isYangpangLogistics(l.deliveryType))) {
    if (!grouped.has(YANGPANG_GROUP)) grouped.set(YANGPANG_GROUP, []);
    grouped.get(YANGPANG_GROUP)!.push(l);
  }
  for (const l of lines.filter((l) => !isYangpangLogistics(l.deliveryType))) {
    const k = groupKey(l.deliveryType, l.sellerId);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k)!.push(l);
  }
  const groups: FeeGroup[] = [];
  let total = 0;
  for (const [key, g] of grouped) {
    const amount = g.reduce((s, l) => s + l.amount, 0);
    let group: FeeGroup;
    if (key === YANGPANG_GROUP || key === GLOBAL_GROUP) {
      const label = key === YANGPANG_GROUP ? "양팡배송" : "양팡직구";
      const fee = key === YANGPANG_GROUP ? rules.fee : rules.globalFee;
      if (amount <= 0) group = { key, label, yangpangLogistics: key === YANGPANG_GROUP, amount: 0, fee: 0, remainingForFree: 0 };
      else if (plusMember || amount >= rules.freeThreshold || fee === 0)
        group = { key, label, yangpangLogistics: key === YANGPANG_GROUP, amount, fee: 0, remainingForFree: 0 };
      else group = { key, label, yangpangLogistics: key === YANGPANG_GROUP, amount, fee, remainingForFree: rules.freeThreshold - amount };
    } else if (key === INSTALL_GROUP) {
      group = { key, label: "양팡설치", yangpangLogistics: false, amount, fee: 0, remainingForFree: 0 }; // 방문 설치·배송비 무료
    } else {
      const first = g[0];
      const label = first.sellerName + " 배송";
      if (amount <= 0) group = { key, label, yangpangLogistics: false, amount: 0, fee: 0, remainingForFree: 0 };
      else if (first.sellerFreeThreshold != null && amount >= first.sellerFreeThreshold)
        group = { key, label, yangpangLogistics: false, amount, fee: 0, remainingForFree: 0 };
      else
        group = {
          key,
          label,
          yangpangLogistics: false,
          amount,
          fee: first.sellerShippingFee,
          remainingForFree: first.sellerFreeThreshold == null ? 0 : first.sellerFreeThreshold - amount,
        };
    }
    groups.push(group);
    total += group.fee;
  }
  return { groups, totalFee: total };
}
