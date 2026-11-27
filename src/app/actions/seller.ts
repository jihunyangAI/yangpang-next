"use server";

import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { flashRedirect, int, optInt, str } from "@/lib/form-action";
import { activeSellerOf, applySeller, requireSelling, type Seller } from "@/lib/seller/seller";
import { addOffer, attributesOf, createSellerProduct, textToHtml, updateOfferAsSeller, type Attribute } from "@/lib/seller/catalog";
import { answerAsSeller, confirmOrders, shipOrder } from "@/lib/seller/orders";
import { sellerOffers } from "@/lib/seller/queries";
import { sellerApprove, sellerReject } from "@/lib/claims";
import { addKeywords, createCampaign, removeKeyword, setCampaignStatus, updateBid, updateBudget } from "@/lib/ads";

/** 셀러센터 버튼들 (Java SellerCenterController · SellerAdController의 POST) */

/** 판매자 역할이 있는 승인된 판매자만 (Java /seller/** hasRole SELLER) */
async function centerSeller() {
  const me = await requireMe();
  if (!me.isSeller) redirect("/seller");
  try {
    return await activeSellerOf(me.id);
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
    redirect("/seller");
  }
}

/** 판매 정지 중이면 판매·광고는 못 바꾼다 (오류는 flashRedirect가 토스트로) */
function selling<T>(s: Seller, fn: () => Promise<T>): () => Promise<T> {
  return async () => {
    requireSelling(s);
    return fn();
  };
}

/** 숫자 칸 (Java parseLong: 비면 0, 숫자가 아니면 업무 오류) */
function num(f: FormData, k: string): number {
  const v = String(f.get(k) ?? "").trim();
  if (v === "") return 0;
  if (!/^-?\d+$/.test(v)) throw new BusinessError("숫자를 확인해 주세요: " + v);
  return Number(v);
}

// ---------- 입점 ----------

export async function applySellerAction(f: FormData) {
  const me = await requireMe();
  await flashRedirect(
    async () => {
      await applySeller(me.id, {
        name: str(f, "name"),
        businessNo: str(f, "businessNo"),
        ceoName: str(f, "ceoName"),
        address: str(f, "address"),
        csPhone: str(f, "csPhone"),
        shippingFee: num(f, "shippingFee"),
        freeThreshold: optInt(f, "freeThreshold"),
      });
    },
    "입점 신청을 접수했어요. 운영자 승인 후 이용할 수 있어요",
    "/seller",
  );
}

// ---------- 판매 상품(오퍼) ----------

export async function updateOfferAction(id: number, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(
    async () => {
      requireSelling(s);
      await updateOfferAsSeller(s.id, id, num(f, "listPrice"), num(f, "salePrice"), num(f, "stock"), str(f, "status"));
    },
    "저장했어요. 아이템 위너를 다시 계산했어요",
    "/seller/offers",
  );
}

// ---------- 새 상품 등록 ----------

/** 카테고리를 고르면 그 카테고리의 속성 입력칸 */
export async function categoryAttributesAction(categoryId: number | null): Promise<Attribute[]> {
  await centerSeller();
  return categoryId == null ? [] : attributesOf(categoryId);
}

/** 오류면 문구만 돌려줘 입력값이 남게 하고(토스트), 성공하면 판매 상품 목록으로 */
export async function createProductAction(_prev: { error: string | null; n: number }, f: FormData): Promise<{ error: string | null; n: number }> {
  const s = await centerSeller();
  let name: string;
  try {
    requireSelling(s);
    const attrs: Record<string, string> = {};
    for (const [k, v] of f.entries()) if (k.startsWith("attr[") && k.endsWith("]")) attrs[k.slice(5, -1)] = String(v);
    const opt = (k: string) => (f.get(k) == null ? null : String(f.get(k)));
    const p = await createSellerProduct(
      s.id,
      {
        categoryId: num(f, "categoryId") || null,
        brandName: opt("brandName"),
        name: str(f, "name"),
        descriptionHtml: textToHtml(opt("description")),
        option1Name: opt("option1Name"),
        option1Values: opt("option1Values"),
        option2Name: opt("option2Name"),
        option2Values: opt("option2Values"),
        listPrice: num(f, "listPrice"),
        salePrice: num(f, "salePrice"),
        stock: num(f, "stock"),
      },
      attrs,
    );
    name = p.name;
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    return { error: e.message, n: _prev.n + 1 };
  }
  await setFlash("상품을 등록했어요");
  redirect("/seller/offers?q=" + encodeURIComponent(name));
}

// ---------- 카탈로그 매칭 ----------

export async function addOfferAction(f: FormData) {
  const s = await centerSeller();
  await flashRedirect(
    async () => {
      requireSelling(s);
      const id = await addOffer(s.id, num(f, "itemId"), num(f, "listPrice"), num(f, "salePrice"), num(f, "stock"));
      return (await sellerOffers(s.id, null, false)).some((o) => o.id === id && o.winner);
    },
    (won) => (won ? "판매를 시작했어요. 지금 아이템 위너예요!" : "판매를 시작했어요. 다른 판매자가 위너예요 (가격·배송을 조정해 보세요)"),
    "/seller/offers",
  );
}

// ---------- 주문 처리 ----------

export async function confirmOrdersAction(f: FormData) {
  const s = await centerSeller();
  const ids = f.getAll("ids").map((v) => Number(v)).filter((n) => Number.isFinite(n));
  await flashRedirect(() => confirmOrders(s.id, ids), (n) => `${n}건 발주 확인했어요 → 상품준비중`, "/seller/orders?status=PREPARING");
}

export async function shipOrderAction(id: number, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(() => shipOrder(s.id, id, str(f, "carrier"), str(f, "trackingNo")), "송장을 등록했어요 → 출고완료", "/seller/orders?status=PREPARING");
}

// ---------- 상품문의 ----------

export async function answerInquiryAction(id: number, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(() => answerAsSeller(s.id, id, str(f, "answer")), "답변을 등록했어요", "/seller/inquiries");
}

// ---------- 반품·교환 검수 ----------

export async function approveClaimAction(claimNo: string) {
  const s = await centerSeller();
  await flashRedirect(() => sellerApprove(s.id, claimNo), "승인했어요. 반품은 환불, 교환은 새 상품 출고로 이어져요", "/seller/claims");
}

export async function rejectClaimAction(claimNo: string, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(() => sellerReject(s.id, claimNo, str(f, "reason")), "거절했어요. 상품은 고객에게 다시 보내져요", "/seller/claims");
}

// ---------- 광고 ----------

export async function createAdAction(f: FormData) {
  const s = await centerSeller();
  await flashRedirect(
    selling(s, () => createCampaign(s.id, num(f, "productId"), num(f, "dailyBudget"), str(f, "keywords"))),
    "광고를 시작했어요. 검색어가 키워드와 같으면 검색 결과에 AD로 보여요",
    "/seller/ads",
  );
}

export async function adStatusAction(id: number, f: FormData) {
  const s = await centerSeller();
  const active = str(f, "active") === "true";
  await flashRedirect(selling(s, () => setCampaignStatus(s.id, id, active)), active ? "광고를 다시 켰어요" : "광고를 멈췄어요", "/seller/ads");
}

export async function adBudgetAction(id: number, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(selling(s, () => updateBudget(s.id, id, num(f, "dailyBudget"))), "하루 예산을 바꿨어요", "/seller/ads");
}

export async function adKeywordsAction(id: number, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(selling(s, () => addKeywords(s.id, id, str(f, "keywords"))), "키워드를 저장했어요", "/seller/ads");
}

export async function adBidAction(keywordId: number, f: FormData) {
  const s = await centerSeller();
  await flashRedirect(selling(s, () => updateBid(s.id, keywordId, int(f, "bid"))), "입찰가를 바꿨어요", "/seller/ads");
}

export async function adKeywordDeleteAction(keywordId: number) {
  const s = await centerSeller();
  await flashRedirect(selling(s, () => removeKeyword(s.id, keywordId)), "키워드를 지웠어요", "/seller/ads");
}
