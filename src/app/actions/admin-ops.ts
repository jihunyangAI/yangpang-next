"use server";

import { requireAdmin } from "@/lib/auth";
import { BusinessError } from "@/lib/flash";
import { bool, flashRedirect, int, optInt, str } from "@/lib/form-action";
import { addCategory, addSynonym, createCoupon, deactivateCoupon, deleteSynonym, renameCategory, updatePolicy } from "@/lib/admin/ops";
import { createManualDeal, rotateDealsIfNeeded } from "@/lib/deals";
import { recomputeRanking, saveRankingWeights } from "@/lib/ranking";
import { jump, resetClock, setAutoRun, setSpeed } from "@/lib/clock";
import { tick } from "@/lib/sim/tick";
import { HOUR } from "@/lib/kst";
import { sql } from "@/lib/db";

/**
 * 관리자 운영 화면 (2부) 폼 처리 — Java AdminCategoryController / AdminCouponController / AdminDealController /
 * AdminPolicyController / AdminRankingController / AdminSynonymController / AdminSimulatorController
 */

// ---- 카테고리
export async function addCategoryAction(f: FormData) {
  await requireAdmin();
  const name = str(f, "name");
  await flashRedirect(() => addCategory(optInt(f, "parentId"), name), `카테고리 '${name.trim()}'를 추가했어요`, "/admin/categories");
}

export async function renameCategoryAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => renameCategory(id, str(f, "name")), "이름을 바꿨어요", "/admin/categories");
}

// ---- 쿠폰
export async function createCouponAction(f: FormData) {
  await requireAdmin();
  const name = str(f, "name");
  await flashRedirect(
    () => {
      const discountValue = parseInt(str(f, "discountValue"), 10);
      if (!Number.isFinite(discountValue)) throw new BusinessError("할인 값을 입력해 주세요");
      return createCoupon({
        name,
        kind: str(f, "kind"),
        discountType: str(f, "discountType"),
        discountValue,
        maxDiscount: optInt(f, "maxDiscount"),
        minOrderAmount: int(f, "minOrderAmount", 0),
        targetCategoryId: optInt(f, "targetCategoryId"),
        validDays: int(f, "validDays", 30),
        totalQuantity: optInt(f, "totalQuantity"),
        signup: bool(f, "signup"),
      });
    },
    `쿠폰 '${name.trim()}'을 만들었어요`,
    "/admin/coupons",
  );
}

export async function deactivateCouponAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => deactivateCoupon(id), "배포를 중지했어요 (이미 받은 쿠폰은 계속 쓸 수 있어요)", "/admin/coupons");
}

// ---- 오늘의 특가
export async function createDealAction(f: FormData) {
  await requireAdmin();
  await flashRedirect(
    async () => {
      const vendorItemId = optInt(f, "vendorItemId");
      const dealPrice = optInt(f, "dealPrice");
      const quantity = optInt(f, "quantity");
      if (vendorItemId == null || dealPrice == null || quantity == null) throw new BusinessError("판매 오퍼 번호·특가·수량을 입력해 주세요");
      await createManualDeal(vendorItemId, dealPrice, quantity, int(f, "maxPerOrder", 1), int(f, "maxPerMember", 1));
      // 방금 등록한 특가 번호 (Java: "특가 #id를 등록했어요")
      return (await sql`select max(id)::int id from deal where vendor_item_id = ${vendorItemId} and source = 'ADMIN'`)[0].id as number;
    },
    (id) => `특가 #${id}를 등록했어요 (오늘 기간 끝까지)`,
    "/admin/deals",
  );
}

export async function rotateDealsAction() {
  await requireAdmin();
  await flashRedirect(() => rotateDealsIfNeeded(true), (n) => `자동 특가를 지금 ${n}개로 교체했어요`, "/admin/deals");
}

// ---- 운영 기준값
export async function updatePolicyAction(key: string, f: FormData) {
  const me = await requireAdmin();
  await flashRedirect(
    () => {
      const raw = str(f, "value").trim();
      if (!/^[+-]?\d+$/.test(raw)) throw new BusinessError("값을 숫자로 입력해 주세요");
      return updatePolicy(key, parseInt(raw, 10), str(f, "reason"), me.email);
    },
    (changed) => (changed ? "기준값을 바꿨어요. 새로 계산하는 것부터 적용돼요" : "값이 그대로예요"),
    "/admin/policies",
  );
}

// ---- 랭킹 가중치
export async function saveRankingAction(f: FormData) {
  await requireAdmin();
  const w: Record<string, number> = {};
  for (const [k, v] of f.entries()) {
    if (typeof v !== "string" || !k.startsWith("w_")) continue;
    const n = v.trim();
    w[k.slice(2)] = /^[+-]?\d+$/.test(n) ? parseInt(n, 10) : -1; // 범위 오류로 안내
  }
  await flashRedirect(() => saveRankingWeights(w), (n) => `가중치를 저장하고 상품 ${n}개의 순위를 다시 계산했어요`, "/admin/ranking");
}

export async function recomputeRankingAction() {
  await requireAdmin();
  await flashRedirect(() => recomputeRanking(), (n) => `상품 ${n}개의 순위를 다시 계산했어요`, "/admin/ranking");
}

// ---- 검색 동의어 (PostgreSQL 검색이 바로 읽음)
const APPLIED = " · 검색에 바로 반영됐어요";

export async function addSynonymAction(f: FormData) {
  await requireAdmin();
  await flashRedirect(() => addSynonym(str(f, "words")), "동의어를 추가했어요" + APPLIED, "/admin/synonyms");
}

export async function deleteSynonymAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => deleteSynonym(id), "동의어를 지웠어요" + APPLIED, "/admin/synonyms");
}

// ---- 시뮬레이터
const BACK = "/admin/simulator";

export async function simSpeedAction(speed: number) {
  await requireAdmin();
  await flashRedirect(
    async () => {
      try {
        await setSpeed(speed);
      } catch (e) {
        throw new BusinessError(e instanceof Error ? e.message : String(e));
      }
    },
    `배속을 ${speed}x로 바꿨어요`,
    BACK,
  );
}

export async function simJumpAction(hours: number) {
  await requireAdmin();
  await flashRedirect(
    async () => {
      try {
        await jump(hours * HOUR);
      } catch (e) {
        throw new BusinessError(e instanceof Error ? e.message : String(e));
      }
      const r = await tick();
      return r.expired + r.deposited + r.depositExpired + r.advanced + r.claims;
    },
    (total) => `${hours}시간 건너뛰고 실행: 처리 ${total}건`,
    BACK,
  );
}

export async function simResetAction() {
  await requireAdmin();
  await flashRedirect(() => resetClock(), "실제 시각·배속 1x로 되돌렸어요", BACK);
}

export async function simAutoAction(on: boolean) {
  await requireAdmin();
  await flashRedirect(() => setAutoRun(on), on ? "자동 실행을 켰어요 (5초마다)" : "자동 실행을 껐어요", BACK);
}

export async function simTickAction() {
  await requireAdmin();
  await flashRedirect(
    () => tick(),
    (r) => `실행 완료: 미결제취소 ${r.expired}, 입금 ${r.deposited}, 입금기한취소 ${r.depositExpired}, 배송진행 ${r.advanced}, 반품·교환 ${r.claims}`,
    BACK,
  );
}
