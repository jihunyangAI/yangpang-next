import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { getMe } from "./auth";
import { BusinessError } from "./flash";
import { arrivalLabel, DELIVERY_LABEL, isYangpangLogistics } from "./delivery";
import { shippingRules } from "./policy";
import { activeDealsFor, calculateShipping, GLOBAL_GROUP, groupKey, INSTALL_GROUP, unitPrice, YANGPANG_GROUP, type FeeLine } from "./pricing";
import { offerById, offerMax, offersByIds, offerSoldOut, optionTextWithCondition, type OfferRow } from "./offers";
import { guestAdd, newestFirst, readGuestCart, writeGuestCart } from "./guest-cart";
import { productImage } from "./catalog";
import { recordCartEvent } from "./events";

/** 장바구니 (Java CartService + CartViewAssembler). 회원은 DB, 비회원은 쿠키 */

export type CartLine = {
  id: number; // 회원: 장바구니 항목 id, 비회원: 판매 오퍼 id
  productId: number;
  itemId: number;
  productName: string;
  optionText: string | null;
  imageUrl: string;
  deliveryType: string;
  deliveryLabel: string;
  salePrice: number;
  listPrice: number;
  quantity: number;
  maxQuantity: number;
  lineAmount: number;
  selected: boolean;
  soldOut: boolean;
  stock: number;
};

export type CartGroup = { key: string; label: string; yangpang: boolean; arrivalText: string; lines: CartLine[]; amount: number; fee: number; remainingForFree: number };

export type CartView = {
  groups: CartGroup[];
  unavailable: CartLine[];
  allSelected: boolean;
  selectedCount: number;
  listAmount: number;
  productAmount: number;
  shippingFee: number;
  totalAmount: number;
  guest: boolean;
};

type Entry = { id: number; vi: OfferRow; quantity: number; selected: boolean; unit: number };

function clamp(vi: OfferRow, q: number) {
  return Math.min(Math.max(q, 1), offerMax(vi));
}

// ---------------------------------------------------------------- 회원 장바구니

export async function addToCart(memberId: number, vendorItemId: number, quantity: number) {
  const vi = await offerById(vendorItemId);
  if (!vi) throw new BusinessError("상품을 찾을 수 없습니다");
  if (offerSoldOut(vi)) throw new BusinessError("품절된 상품입니다");
  const t = await now();
  const old = await sql`select id, quantity from cart_item where member_id = ${memberId} and vendor_item_id = ${vendorItemId}`;
  if (old.length === 0) {
    await sql`insert into cart_item(member_id, vendor_item_id, quantity, selected, created_at, updated_at)
      values (${memberId}, ${vendorItemId}, ${clamp(vi, quantity)}, true, ${t}, ${t})`;
  } else {
    await sql`update cart_item set quantity = ${clamp(vi, old[0].quantity + quantity)}, selected = true, updated_at = ${t} where id = ${old[0].id}`;
  }
}

/** 로그인 직후: 비회원 장바구니를 회원 장바구니로 합친다 (품절 등은 건너뜀) */
export async function mergeGuestCart(memberId: number) {
  const guest = await readGuestCart();
  if (guest.length === 0) return;
  for (const e of newestFirst(guest)) {
    try {
      await addToCart(memberId, e.v, e.q);
    } catch {
      // 품절 등은 건너뛴다
    }
  }
  await writeGuestCart([]);
}

export async function cartCount(): Promise<number> {
  const me = await getMe();
  if (me) return (await sql`select count(*)::int as n from cart_item where member_id = ${me.id}`)[0].n;
  return (await readGuestCart()).length;
}

/** 상품 상세에서 담기 (회원·비회원) */
export async function addForCurrentUser(vendorItemId: number, quantity: number) {
  const me = await getMe();
  if (me) {
    await addToCart(me.id, vendorItemId, quantity);
    await recordCartEvent(me.id, vendorItemId);
    return;
  }
  const vi = await offerById(vendorItemId);
  if (!vi) throw new BusinessError("상품을 찾을 수 없습니다");
  if (offerSoldOut(vi)) throw new BusinessError("품절된 상품입니다");
  await writeGuestCart(guestAdd(await readGuestCart(), vendorItemId, quantity, offerMax(vi)));
}

export async function changeQuantity(id: number, quantity: number) {
  const me = await getMe();
  if (me) {
    const rows = await sql`select vendor_item_id from cart_item where id = ${id} and member_id = ${me.id}`;
    if (rows.length === 0) throw new BusinessError("장바구니 상품을 찾을 수 없습니다");
    const vi = await offerById(rows[0].vendor_item_id);
    if (!vi) return;
    await sql`update cart_item set quantity = ${clamp(vi, quantity)}, updated_at = ${await now()} where id = ${id}`;
    return;
  }
  const vi = await offerById(id);
  if (!vi) return;
  const g = await readGuestCart();
  await writeGuestCart(g.map((e) => (e.v === id ? { ...e, q: Math.min(offerMax(vi), Math.max(1, quantity)) } : e)));
}

export async function selectLine(id: number, selected: boolean) {
  const me = await getMe();
  if (me) {
    const r = await sql`update cart_item set selected = ${selected} where id = ${id} and member_id = ${me.id}`;
    if (r.count === 0) throw new BusinessError("장바구니 상품을 찾을 수 없습니다");
    return;
  }
  const g = await readGuestCart();
  await writeGuestCart(g.map((e) => (e.v === id ? { ...e, s: selected } : e)));
}

export async function selectAll(selected: boolean) {
  const me = await getMe();
  if (me) {
    await sql`update cart_item set selected = ${selected} where member_id = ${me.id}`;
    return;
  }
  await writeGuestCart((await readGuestCart()).map((e) => ({ ...e, s: selected })));
}

export async function removeLine(id: number) {
  const me = await getMe();
  if (me) {
    const r = await sql`delete from cart_item where id = ${id} and member_id = ${me.id}`;
    if (r.count === 0) throw new BusinessError("장바구니 상품을 찾을 수 없습니다");
    return;
  }
  await writeGuestCart((await readGuestCart()).filter((e) => e.v !== id));
}

export async function removeSelected() {
  const me = await getMe();
  if (me) {
    await sql`delete from cart_item where member_id = ${me.id} and selected`;
    return;
  }
  await writeGuestCart((await readGuestCart()).filter((e) => !e.s));
}

export async function removeUnavailable() {
  const me = await getMe();
  if (me) {
    const rows = await sql`select id, vendor_item_id from cart_item where member_id = ${me.id}`;
    const offers = await offersByIds(rows.map((r) => r.vendor_item_id));
    const ids = rows.filter((r) => {
      const o = offers.get(r.vendor_item_id);
      return o && offerSoldOut(o);
    }).map((r) => r.id);
    if (ids.length > 0) await sql`delete from cart_item where id in ${sql(ids)}`;
    return;
  }
  const g = await readGuestCart();
  const offers = await offersByIds(g.map((e) => e.v));
  await writeGuestCart(g.filter((e) => {
    const o = offers.get(e.v);
    return !(o && offerSoldOut(o));
  }));
}

/** 주문한 상품을 장바구니에서 뺀다 */
export async function removeVendorItems(memberId: number, vendorItemIds: number[]) {
  if (vendorItemIds.length > 0) await sql`delete from cart_item where member_id = ${memberId} and vendor_item_id in ${sql(vendorItemIds)}`;
}

// ---------------------------------------------------------------- 화면 데이터

export async function cartView(): Promise<CartView> {
  const me = await getMe();
  if (me) {
    const rows = await sql`select id, vendor_item_id, quantity, selected from cart_item where member_id = ${me.id} order by created_at desc, id desc`;
    const offers = await offersByIds(rows.map((r) => r.vendor_item_id));
    const deals = await activeDealsFor([...offers.keys()]);
    const entries: Entry[] = [];
    for (const r of rows) {
      const vi = offers.get(r.vendor_item_id);
      if (!vi) continue;
      entries.push({ id: r.id, vi, quantity: r.quantity, selected: r.selected, unit: unitPrice(vi, deals.get(vi.id), me.isPlus, me.isBiz).unit });
    }
    return build(entries, me.isPlus, false);
  }
  const saved = newestFirst(await readGuestCart());
  const offers = await offersByIds(saved.map((e) => e.v));
  const deals = await activeDealsFor([...offers.keys()]);
  const entries: Entry[] = [];
  for (const e of saved) {
    const vi = offers.get(e.v);
    if (vi) entries.push({ id: e.v, vi, quantity: e.q, selected: e.s, unit: unitPrice(vi, deals.get(vi.id), false).unit });
  }
  return build(entries, false, true);
}

function feeLine(c: Entry): FeeLine {
  return {
    deliveryType: c.vi.deliveryType,
    sellerId: c.vi.sellerId,
    sellerName: c.vi.sellerName,
    sellerShippingFee: c.vi.sellerShippingFee,
    sellerFreeThreshold: c.vi.sellerFreeThreshold,
    amount: c.unit * c.quantity,
  };
}

async function build(items: Entry[], plusMember: boolean, guest: boolean): Promise<CartView> {
  const at = await now();
  const available = items.filter((c) => !offerSoldOut(c.vi));
  const selected = available.filter((c) => c.selected);
  const fees = calculateShipping(selected.map(feeLine), plusMember, await shippingRules());

  // 화면 묶음은 선택 여부와 상관없이 모든 구매 가능 상품으로 만든다
  const grouped = new Map<string, Entry[]>();
  for (const c of available.filter((c) => isYangpangLogistics(c.vi.deliveryType))) {
    if (!grouped.has(YANGPANG_GROUP)) grouped.set(YANGPANG_GROUP, []);
    grouped.get(YANGPANG_GROUP)!.push(c);
  }
  for (const c of available.filter((c) => !isYangpangLogistics(c.vi.deliveryType))) {
    const k = groupKey(c.vi.deliveryType, c.vi.sellerId);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k)!.push(c);
  }
  const toLine = (c: Entry): CartLine => ({
    id: c.id,
    productId: c.vi.productId,
    itemId: c.vi.itemId,
    productName: c.vi.productName,
    optionText: optionTextWithCondition(c.vi),
    imageUrl: productImage(c.vi.productId, 1, c.vi.categoryName),
    deliveryType: c.vi.deliveryType,
    deliveryLabel: DELIVERY_LABEL[c.vi.deliveryType],
    salePrice: c.unit,
    listPrice: c.vi.listPrice,
    quantity: c.quantity,
    maxQuantity: offerMax(c.vi),
    lineAmount: c.unit * c.quantity,
    selected: c.selected,
    soldOut: offerSoldOut(c.vi),
    stock: c.vi.stock,
  });
  const groups: CartGroup[] = [];
  for (const [key, list] of grouped) {
    const first = list[0];
    const yangpang = isYangpangLogistics(first.vi.deliveryType);
    const fee = fees.groups.find((g) => g.key === key);
    const label = yangpang
      ? "양팡배송 상품"
      : key === INSTALL_GROUP
        ? "양팡설치 (방문 설치·무료)"
        : key === GLOBAL_GROUP
          ? "양팡직구 (해외 배송)"
          : first.vi.sellerName + " 판매자배송";
    groups.push({
      key,
      label,
      yangpang,
      arrivalText: arrivalLabel(first.vi.deliveryType, at),
      lines: list.map(toLine),
      amount: fee?.amount ?? 0,
      fee: fee?.fee ?? 0,
      remainingForFree: fee?.remainingForFree ?? 0,
    });
  }
  const listAmount = selected.reduce((s, c) => s + c.vi.listPrice * c.quantity, 0);
  const productAmount = selected.reduce((s, c) => s + c.unit * c.quantity, 0);
  return {
    groups,
    unavailable: items.filter((c) => offerSoldOut(c.vi)).map(toLine),
    allSelected: available.length > 0 && selected.length === available.length,
    selectedCount: selected.length,
    listAmount,
    productAmount,
    shippingFee: fees.totalFee,
    totalAmount: productAmount + fees.totalFee,
    guest,
  };
}
