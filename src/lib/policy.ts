import { sql } from "./db";

/** 운영 기준값 (Java Policy enum). 기본값은 DB에 행이 없을 때만 쓴다 */
export const POLICY_DEFAULTS = {
  SHIPPING_FREE_THRESHOLD: 19_800,
  SHIPPING_FEE: 3_000,
  GLOBAL_SHIPPING_FEE: 3_000,
  GLOBAL_RETURN_FEE: 15_000,
  RETURN_WINDOW_DAYS: 7,
  PLUS_RETURN_WINDOW_DAYS: 30,
  PAYMENT_TIMEOUT_MINUTES: 10,
  GIFT_ACCEPT_DAYS: 5,
  PURCHASE_CASH_PERCENT: 1,
  DELAY_COMPENSATION_CASH: 1_000,
  PLUS_MONTHLY_FEE: 7_890,
  SUBSCRIPTION_DISCOUNT_PERCENT: 5,
  PARTNERS_RATE_PERCENT: 3,
  SELLER_COMMISSION_PERCENT: 10,
  FULFILLMENT_FEE_PERCENT: 5,
  SETTLEMENT_PAY_AFTER_DAYS: 7,
  SELLER_WARNING_SCORE: 40,
  ATTENDANCE_DAILY_CASH: 30,
  ATTENDANCE_STREAK_BONUS: 300,
  INVITE_REWARD_CASH: 3_000,
  INVITE_MONTHLY_LIMIT: 10,
  SEASON_THEME: 0, // 0 자동(11/20~12/26 07시) · 1 홀리데이 켜기 · 2 끄기 (lib/season.ts)
} as const;

export type PolicyKey = keyof typeof POLICY_DEFAULTS;
export type PolicyMap = Record<PolicyKey, number>;

let cache: { map: PolicyMap; at: number } | null = null;
const TTL_MS = 30_000; // 서버리스 인스턴스끼리 메모리를 나누지 않으므로 짧게 기억

export async function policies(): Promise<PolicyMap> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.map;
  const map = { ...POLICY_DEFAULTS } as PolicyMap;
  const rows = await sql`select key, value from policy_setting`;
  for (const r of rows) if (r.key in map) map[r.key as PolicyKey] = Number(r.value);
  cache = { map, at: Date.now() };
  return map;
}

export async function policy(key: PolicyKey): Promise<number> {
  return (await policies())[key];
}

export function invalidatePolicies() {
  cache = null;
}

export type ShippingRules = { freeThreshold: number; fee: number; globalFee: number };

export async function shippingRules(): Promise<ShippingRules> {
  const p = await policies();
  return { freeThreshold: p.SHIPPING_FREE_THRESHOLD, fee: p.SHIPPING_FEE, globalFee: p.GLOBAL_SHIPPING_FEE };
}
