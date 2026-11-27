import "server-only";
import { cookies } from "next/headers";
import { sql } from "./db";
import { now } from "./clock";
import { arrivalLabel, type Region } from "./delivery";
import { benefitText, discountFor, type CouponSpec } from "./coupons";
import { GLOBAL_GROUP, groupKey, INSTALL_GROUP, YANGPANG_GROUP } from "./pricing";
import { optionTextWithCondition } from "./offers";
import { productImage } from "./catalog";
import { fmtMonthDayDow } from "./kst";
import { AUTO, installDates, listAmount, payAmount, price, productAmount, type Line, type Selection } from "./orders";

/** 주문서 (Java CheckoutDraft · CheckoutViewAssembler · CheckoutView) */

// ---- 주문서에 올릴 상품 (Java는 세션, 여기서는 쿠키) ----
const COOKIE = "yp_checkout";
export type Draft = { items: Line[]; fromCart: boolean };

export async function saveDraft(d: Draft) {
  (await cookies()).set(COOKIE, encodeURIComponent(JSON.stringify(d)), { path: "/", sameSite: "lax", httpOnly: true, maxAge: 6 * 3600 });
}

export async function loadDraft(): Promise<Draft | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const d = JSON.parse(decodeURIComponent(raw));
    if (!Array.isArray(d.items) || d.items.length === 0) return null;
    return { items: d.items.map((i: Line) => ({ vendorItemId: Number(i.vendorItemId), quantity: Math.max(1, Number(i.quantity) || 1) })), fromCart: !!d.fromCart };
  } catch {
    return null;
  }
}

export async function clearDraft() {
  (await cookies()).delete(COOKIE);
}

// ---- 화면 값 → 쿠폰·캐시 선택 ----
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
export const parseNum = (s: string | null | undefined) => {
  if (s == null || !String(s).trim()) return null;
  const n = Number(String(s).trim().replace(/,/g, ""));
  return Number.isFinite(n) ? Math.trunc(n) : null;
};

/** pc_{줄번호}=쿠폰, cartCoupon=쿠폰, cash=금액, manual=true면 직접 고른 값 사용 (아니면 가장 유리한 쿠폰 자동) */
export function selectionOf(get: (k: string) => string | null | undefined, keys: string[]): Selection {
  if (get("manual") !== "true") return AUTO;
  const productCoupons = new Map<number, number>();
  for (const k of keys) {
    if (k.startsWith("pc_")) {
      const idx = parseInt(k.slice(3), 10);
      const v = parseNum(get(k));
      if (Number.isFinite(idx) && v != null) productCoupons.set(idx, v);
    }
  }
  return { auto: false, productCoupons, cartCouponId: parseNum(get("cartCoupon")), cashRequested: Math.max(0, parseNum(get("cash")) ?? 0) };
}

export function selectionFromSearch(sp: SP): Selection {
  return selectionOf((k) => one(sp[k]), Object.keys(sp));
}

export const REQUEST_NOTES = ["문 앞에 놓아주세요", "경비실에 맡겨주세요", "택배함에 넣어주세요", "직접 받을게요", "배송 전 연락 부탁드립니다"];
export const ENTRANCE_LABEL: Record<string, string> = { FREE: "자유출입 가능", PASSWORD: "공동현관 비밀번호", CALL: "경비실 호출", ETC: "기타" };

export type AddressRow = {
  id: number;
  label: string | null;
  recipient: string;
  phone: string;
  zipcode: string;
  address1: string;
  address2: string | null;
  region: Region;
  entranceType: string;
  entranceNote: string | null;
  requestNote: string | null;
  isDefault: boolean;
};

export async function addressesOf(memberId: number): Promise<AddressRow[]> {
  const rows = await sql`select * from address where member_id = ${memberId} order by is_default desc, id asc`;
  return rows.map((a) => ({
    id: a.id,
    label: a.label,
    recipient: a.recipient,
    phone: a.phone,
    zipcode: a.zipcode,
    address1: a.address1,
    address2: a.address2,
    region: a.region,
    entranceType: a.entrance_type,
    entranceNote: a.entrance_note,
    requestNote: a.request_note,
    isDefault: a.is_default,
  }));
}

export type CouponOption = { memberCouponId: number; name: string; benefit: string; discount: number };

export async function checkoutView(memberId: number, plusMember: boolean, draft: Draft, addressId: number | null, selection: Selection) {
  const m = (await sql`select name, email, phone, customs_code from member where id = ${memberId}`)[0];
  const addresses = await addressesOf(memberId);
  const selected = addresses.find((a) => a.id === addressId) ?? addresses[0] ?? null;
  const region: Region = selected?.region ?? "METRO";
  const p = await price(memberId, plusMember, draft.items, selection);
  const at = await now();

  const option = (c: CouponSpec, discount: number): CouponOption => ({ memberCouponId: c.memberCouponId, name: c.name, benefit: benefitText(c), discount });

  // 배송 묶음별 상품 줄 (양팡 물류 먼저)
  const grouped = new Map<string, { firstType: string; sellerName: string; lines: unknown[] }>();
  grouped.set(YANGPANG_GROUP, { firstType: "YANGPANG", sellerName: "", lines: [] });
  draft.items.forEach((l, i) => {
    const vi = p.offers.get(l.vendorItemId)!;
    const key = groupKey(vi.deliveryType, vi.sellerId);
    if (!grouped.has(key) || grouped.get(key)!.lines.length === 0) {
      const g = grouped.get(key) ?? { firstType: vi.deliveryType, sellerName: vi.sellerName, lines: [] };
      if (g.lines.length === 0) {
        g.firstType = vi.deliveryType;
        g.sellerName = vi.sellerName;
      }
      grouped.set(key, g);
    }
    const d = p.discounts.lines[i];
    grouped.get(key)!.lines.push({
      index: i,
      productId: vi.productId,
      productName: vi.productName,
      optionText: optionTextWithCondition(vi),
      imageUrl: productImage(vi.productId, 1, vi.categoryName),
      quantity: l.quantity,
      salePrice: vi.salePrice,
      lineAmount: d.amount,
      couponOptions: (p.productCouponOptions.get(i) ?? []).map((c) => option(c, discountFor(c, d.amount))),
      chosenCoupon: d.productCouponId,
      couponDiscount: d.productCouponDiscount,
    });
  });
  type CLine = {
    index: number; productId: number; productName: string; optionText: string | null; imageUrl: string; quantity: number;
    salePrice: number; lineAmount: number; couponOptions: CouponOption[]; chosenCoupon: number | null; couponDiscount: number;
  };
  const groups: { label: string; arrivalText: string; fee: number; lines: CLine[] }[] = [];
  for (const [key, g] of grouped) {
    if (g.lines.length === 0) continue;
    const install = key === INSTALL_GROUP;
    const fee = p.shipping.groups.find((x) => x.key === key);
    groups.push({
      label: key === YANGPANG_GROUP ? "양팡배송" : install ? "양팡설치 (방문 설치·무료)" : key === GLOBAL_GROUP ? "양팡직구 (해외 배송)" : g.sellerName + " 판매자배송",
      arrivalText: install ? "아래에서 고른 날 방문 설치" : arrivalLabel(g.firstType, at, region),
      fee: fee?.fee ?? 0,
      lines: g.lines as CLine[],
    });
  }

  // 장바구니 쿠폰 선택지: 지금 고른 상품 쿠폰 적용 후 합계 기준 예상 할인
  const base = p.discounts.lines.reduce((s, l) => s + l.amount - l.productCouponDiscount, 0);
  const cartOptions = p.cartCouponOptions.map((c) => option(c, discountFor(c, base)));

  const offers = [...p.offers.values()];
  const needsInstall = offers.some((v) => v.deliveryType === "INSTALL");
  const installOptions = needsInstall ? (await installDates(region)).map((d) => ({ date: d, label: fmtMonthDayDow(d) })) : [];
  const prodAmount = productAmount(p);
  const couponDisc = p.discounts.productCouponDiscount + p.discounts.cartCouponDiscount;
  return {
    buyerName: m.name as string,
    buyerEmail: m.email as string,
    buyerPhone: m.phone as string,
    addresses,
    selectedAddress: selected,
    groups,
    listAmount: listAmount(p),
    productAmount: prodAmount,
    productCouponDiscount: p.discounts.productCouponDiscount,
    cartCouponDiscount: p.discounts.cartCouponDiscount,
    couponDiscount: couponDisc,
    cartCouponOptions: cartOptions,
    chosenCartCoupon: p.chosenCartCoupon,
    cashBalance: p.cashBalance,
    cashUsed: p.discounts.cash,
    shippingFee: p.shipping.totalFee,
    payAmount: payAmount(p),
    warnings: p.discounts.warnings,
    needsCustomsCode: offers.some((v) => v.deliveryType === "GLOBAL"),
    savedCustomsCode: m.customs_code as string | null,
    installDates: installOptions,
    itemCount: groups.reduce((s, g) => s + g.lines.length, 0),
    maxCash: Math.min(p.cashBalance, prodAmount - couponDisc),
  };
}
