import "server-only";
import { sql, type Db } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { num } from "./format";

/** 쿠폰 (Java Coupon, CouponSpec, DiscountCalculator, CouponService) */

export type CouponSpec = {
  memberCouponId: number;
  name: string;
  kind: "PRODUCT" | "CART";
  discountType: "AMOUNT" | "RATE";
  value: number;
  maxDiscount: number | null;
  minOrderAmount: number;
  targetCategoryId: number | null;
  targetProductId: number | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function specOf(r: any, memberCouponId = 0): CouponSpec {
  return {
    memberCouponId,
    name: r.name,
    kind: r.coupon_type,
    discountType: r.discount_type,
    value: r.discount_value,
    maxDiscount: r.max_discount,
    minOrderAmount: r.min_order_amount,
    targetCategoryId: r.target_category_id,
    targetProductId: r.target_product_id,
  };
}

/** 이 상품에 쓸 수 있는 쿠폰인지 (카테고리 경로는 대분류~소분류 id 집합) */
export function appliesTo(c: CouponSpec, productId: number, categoryPath: Set<number>): boolean {
  if (c.targetProductId != null && c.targetProductId !== productId) return false;
  return c.targetCategoryId == null || categoryPath.has(c.targetCategoryId);
}

/** 대상 금액에 대한 할인액 (10원 단위 내림, 대상 금액을 넘지 않음). 최소 주문금액 미달이면 0 */
export function discountFor(c: CouponSpec, amount: number): number {
  if (amount <= 0 || amount < c.minOrderAmount) return 0;
  let d = c.discountType === "AMOUNT" ? c.value : Math.floor((amount * c.value) / 100);
  if (c.maxDiscount != null) d = Math.min(d, c.maxDiscount);
  d = Math.min(d, amount);
  return Math.floor(d / 10) * 10;
}

export function benefitText(c: { discountType: string; value: number; maxDiscount: number | null }): string {
  return c.discountType === "AMOUNT" ? `${num(c.value)}원` : `${c.value}%` + (c.maxDiscount == null ? "" : ` (최대 ${num(c.maxDiscount)}원)`);
}

// ---------------------------------------------------------------- 할인 계산 (순수 로직)

export type DLine = { index: number; productId: number; categoryPath: Set<number>; amount: number };
export type DLineResult = { index: number; amount: number; productCouponId: number | null; productCouponDiscount: number; cartCouponDiscount: number; cash: number };
export type DResult = { lines: DLineResult[]; cartCouponId: number | null; productCouponDiscount: number; cartCouponDiscount: number; cash: number; warnings: string[] };

export const lineDiscount = (l: DLineResult) => l.productCouponDiscount + l.cartCouponDiscount;
export const lineAfterCoupons = (l: DLineResult) => l.amount - lineDiscount(l);
export const linePayable = (l: DLineResult) => lineAfterCoupons(l) - l.cash;
export const couponDiscount = (r: DResult) => r.productCouponDiscount + r.cartCouponDiscount;
export const afterCoupons = (r: DResult) => r.lines.reduce((s, l) => s + lineAfterCoupons(l), 0);

/** total을 weights 비율로 나눈다. 나머지는 가장 큰 항목에 (같으면 번호가 작은 쪽) */
export function allocate(total: number, weights: Map<number, number>): Map<number, number> {
  const result = new Map<number, number>();
  const sum = [...weights.values()].reduce((a, b) => a + b, 0);
  if (total <= 0 || sum <= 0) return result;
  const keys = [...weights.keys()].sort((a, b) => a - b);
  let given = 0;
  for (const k of keys) {
    const part = Math.floor((total * weights.get(k)!) / sum);
    result.set(k, part);
    given += part;
  }
  let biggest = keys[0];
  for (const k of keys) if (weights.get(k)! > weights.get(biggest)!) biggest = k;
  result.set(biggest, result.get(biggest)! + (total - given));
  return result;
}

/** 판매가 → 상품 쿠폰(상품당 1장) → 장바구니 쿠폰(주문당 1장, 비율 안분) → 양팡캐시(남은 금액 비율 안분) */
export function calculateDiscount(lines: DLine[], productCoupons: Map<number, CouponSpec>, cartCoupon: CouponSpec | null, cashRequested: number, cashBalance: number): DResult {
  const warnings: string[] = [];
  const pcd = new Map<number, number>();
  const pcId = new Map<number, number>();
  const used = new Set<number>();
  for (const l of lines) {
    const c = productCoupons.get(l.index);
    if (!c) continue;
    if (c.kind !== "PRODUCT" || !appliesTo(c, l.productId, l.categoryPath)) {
      warnings.push(`'${c.name}'은(는) 이 상품에 쓸 수 없어요`);
      continue;
    }
    if (used.has(c.memberCouponId)) {
      warnings.push(`'${c.name}'은(는) 한 상품에만 쓸 수 있어요`);
      continue;
    }
    used.add(c.memberCouponId);
    const d = discountFor(c, l.amount);
    if (d === 0) {
      warnings.push(`'${c.name}' 최소 주문금액을 채우지 못했어요`);
      continue;
    }
    pcd.set(l.index, d);
    pcId.set(l.index, c.memberCouponId);
  }
  let ccd = new Map<number, number>();
  let cartId: number | null = null;
  if (cartCoupon) {
    if (cartCoupon.kind !== "CART") warnings.push(`'${cartCoupon.name}'은(는) 장바구니 쿠폰이 아니에요`);
    else {
      const base = new Map<number, number>();
      for (const l of lines) if (appliesTo(cartCoupon, l.productId, l.categoryPath)) base.set(l.index, l.amount - (pcd.get(l.index) ?? 0));
      const d = discountFor(cartCoupon, [...base.values()].reduce((a, b) => a + b, 0));
      if (d === 0) warnings.push(`'${cartCoupon.name}' 최소 주문금액을 채우지 못했어요`);
      else {
        ccd = allocate(d, base);
        cartId = cartCoupon.memberCouponId;
      }
    }
  }
  const remain = new Map<number, number>();
  for (const l of lines) remain.set(l.index, l.amount - (pcd.get(l.index) ?? 0) - (ccd.get(l.index) ?? 0));
  const remainTotal = [...remain.values()].reduce((a, b) => a + b, 0);
  const cash = Math.max(0, Math.min(Math.min(cashRequested, cashBalance), remainTotal));
  const cashAlloc = allocate(cash, remain);
  const results = lines.map((l) => ({
    index: l.index,
    amount: l.amount,
    productCouponId: pcId.get(l.index) ?? null,
    productCouponDiscount: pcd.get(l.index) ?? 0,
    cartCouponDiscount: ccd.get(l.index) ?? 0,
    cash: cashAlloc.get(l.index) ?? 0,
  }));
  return {
    lines: results,
    cartCouponId: cartId,
    productCouponDiscount: [...pcd.values()].reduce((a, b) => a + b, 0),
    cartCouponDiscount: [...ccd.values()].reduce((a, b) => a + b, 0),
    cash,
    warnings,
  };
}

/** 상품 쿠폰 자동 선택: (상품, 쿠폰) 조합을 할인액 큰 순서로 하나씩 배정 */
export function bestProductCoupons(lines: DLine[], owned: CouponSpec[]): Map<number, CouponSpec> {
  const pairs: { line: number; coupon: CouponSpec; discount: number }[] = [];
  for (const l of lines)
    for (const c of owned) {
      if (c.kind === "PRODUCT" && appliesTo(c, l.productId, l.categoryPath)) {
        const d = discountFor(c, l.amount);
        if (d > 0) pairs.push({ line: l.index, coupon: c, discount: d });
      }
    }
  pairs.sort((a, b) => b.discount - a.discount);
  const chosen = new Map<number, CouponSpec>();
  const usedC = new Set<number>();
  for (const p of pairs) {
    if (chosen.has(p.line) || usedC.has(p.coupon.memberCouponId)) continue;
    chosen.set(p.line, p.coupon);
    usedC.add(p.coupon.memberCouponId);
  }
  return chosen;
}

/** 장바구니 쿠폰 자동 선택: 상품 쿠폰을 적용한 뒤 할인이 가장 큰 것 */
export function bestCartCoupon(lines: DLine[], productCoupons: Map<number, CouponSpec>, owned: CouponSpec[]): CouponSpec | null {
  let best: CouponSpec | null = null;
  let bestD = 0;
  for (const c of owned) {
    if (c.kind !== "CART") continue;
    const d = calculateDiscount(lines, productCoupons, c, 0, 0).cartCouponDiscount;
    if (d > bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

// ---------------------------------------------------------------- 받기·사용·복원 (CouponService)

const issuable = (c: { active: boolean; total_quantity: number | null; issued_count: number; ends_at: Date | null }, t: Date) =>
  c.active && !(c.total_quantity != null && c.issued_count >= c.total_quantity) && (c.ends_at == null || t < new Date(c.ends_at));

export function isIssuable(c: { active: boolean; total_quantity: number | null; issued_count: number; ends_at: Date | null }, t: Date) {
  return issuable(c, t);
}

async function issue(db: Db, memberId: number, couponId: number) {
  const t = await now();
  const c = (await db`select * from coupon where id = ${couponId} for update`)[0];
  if (!c) throw new BusinessError("쿠폰이 없어요");
  if (!issuable(c as never, t)) throw new BusinessError("쿠폰이 모두 소진되었거나 기간이 끝났어요");
  if ((await db`select 1 from member_coupon where member_id = ${memberId} and coupon_id = ${couponId}`).length > 0) throw new BusinessError("이미 받은 쿠폰이에요");
  await db`update coupon set issued_count = issued_count + 1 where id = ${couponId}`;
  await db`insert into member_coupon(member_id, coupon_id, status, issued_at, expires_at)
    values (${memberId}, ${couponId}, 'AVAILABLE', ${t}, ${new Date(t.getTime() + c.valid_days * 86_400_000)})`;
}

/** 쿠폰 받기 (회원당 1장) */
export async function downloadCoupon(memberId: number, couponId: number) {
  await sql.begin(async (tx) => {
    const c = (await tx`select downloadable from coupon where id = ${couponId}`)[0];
    if (!c) throw new BusinessError("쿠폰이 없어요");
    if (!c.downloadable) throw new BusinessError("받을 수 없는 쿠폰이에요");
    await issue(tx, memberId, couponId);
  });
}

/** 가입 등 자동 지급 쿠폰 */
export async function issueAutoCoupons(memberId: number, trigger: string, db: Db = sql) {
  for (const c of await db`select id from coupon where active and auto_issue = ${trigger}`) {
    if ((await db`select 1 from member_coupon where member_id = ${memberId} and coupon_id = ${c.id}`).length === 0) await issue(db, memberId, c.id);
  }
}

export type OwnedCoupon = CouponSpec & { couponId: number; expiresAt: Date; benefit: string };

/** 지금 쓸 수 있는 내 쿠폰 (기간 지난 것은 만료로 바꿔 둔다) */
export async function usableCoupons(memberId: number): Promise<OwnedCoupon[]> {
  const t = await now();
  await sql`update member_coupon set status = 'EXPIRED' where member_id = ${memberId} and status = 'AVAILABLE' and expires_at <= ${t}`;
  const rows = await sql`select mc.id as mc_id, mc.expires_at, c.* from member_coupon mc join coupon c on c.id = mc.coupon_id
    where mc.member_id = ${memberId} and mc.status = 'AVAILABLE' and mc.expires_at > ${t}`;
  return rows.map((r) => ({ ...specOf(r, r.mc_id), couponId: r.id, expiresAt: r.expires_at, benefit: benefitText(specOf(r)) }));
}

/** 주문에 사용 표시. 쓸 수 없는 쿠폰이 섞여 있으면 실패 */
export async function useCoupons(db: Db, memberId: number, memberCouponIds: number[], orderId: number) {
  if (memberCouponIds.length === 0) return;
  const t = await now();
  const rows = await db`select id, status, expires_at from member_coupon where id in ${sql(memberCouponIds)} and member_id = ${memberId} for update`;
  if (rows.length !== memberCouponIds.length || rows.some((r) => r.status !== "AVAILABLE" || t >= new Date(r.expires_at))) {
    throw new BusinessError("사용할 수 없는 쿠폰이 있어요. 주문서를 다시 확인해 주세요");
  }
  await db`update member_coupon set status = 'USED', used_order_id = ${orderId}, used_at = ${t} where id in ${sql(memberCouponIds)}`;
}

/** 주문 전체 취소·결제 실패 시 그 주문에 쓴 쿠폰을 되돌린다 */
export async function restoreCouponsForOrder(db: Db, orderId: number) {
  const t = await now();
  await db`update member_coupon set status = case when expires_at > ${t} then 'AVAILABLE' else 'EXPIRED' end,
    used_order_id = null, used_at = null where used_order_id = ${orderId}`;
}
