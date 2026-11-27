"use server";

import { requireAdmin } from "@/lib/auth";
import { BusinessError } from "@/lib/flash";
import { flashRedirect, int, optInt, optStr, str } from "@/lib/form-action";
import { confirmDeposit } from "@/lib/orders";
import { adminAdvanceClaim } from "@/lib/admin/orders";
import { createDirectProduct, textToHtml, updateProduct, updateVendorItem } from "@/lib/admin/catalog";
import { approveSeller, rejectSeller } from "@/lib/admin/sellers";
import { liftSeller, recomputeSellerScores, suspendSeller, warnSeller } from "@/lib/settlement";
import { refreshAllProducts } from "@/lib/product-summary";
import { answerCs, answerProductInquiry, deleteFaq, saveFaq } from "@/lib/admin/cs";

/**
 * 관리자 화면 폼 처리 1 (Java AdminOrderController, AdminClaimController, AdminProductController,
 * AdminSellerController, AdminInquiryController, AdminCsController). 모두 ADMIN만.
 */

// ---------------------------------------------------------------- 주문·클레임

export async function confirmDepositAction(orderNo: string) {
  await requireAdmin();
  await flashRedirect(() => confirmDeposit(orderNo, "ADMIN"), "입금 확인 처리했어요 (모의)", `/admin/orders/${orderNo}`);
}

export async function advanceClaimAction(claimNo: string) {
  await requireAdmin();
  await flashRedirect(() => adminAdvanceClaim(claimNo), (ok) => (ok ? `${claimNo} 다음 단계로 진행했어요` : "진행할 수 없는 상태예요"), "/admin/claims");
}

// ---------------------------------------------------------------- 상품

export async function createProductAction(f: FormData) {
  await requireAdmin();
  await flashRedirect(
    () => {
      if (str(f, "name").trim() === "") throw new BusinessError("상품명을 입력해 주세요");
      return createDirectProduct({
        categoryId: optInt(f, "categoryId"),
        brandName: optStr(f, "brandName"),
        name: str(f, "name"),
        descriptionHtml: textToHtml(optStr(f, "description")),
        option1Name: optStr(f, "option1Name"),
        option1Values: optStr(f, "option1Values"),
        option2Name: optStr(f, "option2Name"),
        option2Values: optStr(f, "option2Values"),
        listPrice: int(f, "listPrice"),
        salePrice: int(f, "salePrice"),
        stock: int(f, "stock"),
        deliveryType: str(f, "deliveryType") || "YANGPANG",
      });
    },
    (id) => `상품을 등록했어요 (#${id})`,
    (id) => `/admin/products/${id}`,
  );
}

export async function updateProductAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => updateProduct(id, str(f, "name"), int(f, "categoryId"), str(f, "status")), "상품 정보를 저장했어요", `/admin/products/${id}`);
}

export async function updateOfferAction(productId: number, vendorItemId: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(
    () => updateVendorItem(vendorItemId, int(f, "listPrice"), int(f, "salePrice"), int(f, "stock"), str(f, "status")),
    `판매 오퍼 #${vendorItemId}를 저장했어요`,
    `/admin/products/${productId}`,
  );
}

// ---------------------------------------------------------------- 판매자

export async function approveSellerAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => approveSeller(id), "입점을 승인했어요. 담당 회원에게 판매자 권한이 부여됩니다", "/admin/sellers");
}

export async function rejectSellerAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => rejectSeller(id), "입점을 반려했어요", "/admin/sellers");
}

export async function warnSellerAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => warnSeller(id, str(f, "reason"), "ADMIN"), "경고를 보냈어요", `/admin/sellers/${id}`);
}

export async function suspendSellerAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => suspendSeller(id, str(f, "reason")), (n) => `판매를 정지했어요. 판매 중이던 오퍼 ${n}개를 멈췄어요`, `/admin/sellers/${id}`);
}

export async function liftSellerAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => liftSeller(id, str(f, "reason")), (n) => `판매 정지를 풀었어요. 오퍼 ${n}개를 다시 판매해요`, `/admin/sellers/${id}`);
}

export async function recomputeScoresAction() {
  await requireAdmin();
  await flashRedirect(() => recomputeSellerScores(), (n) => `판매자 ${n}곳의 점수를 다시 계산하고 아이템 위너를 다시 골랐어요`, "/admin/sellers");
}

export async function recomputeWinnersAction() {
  await requireAdmin();
  await flashRedirect(() => refreshAllProducts(), "아이템 위너를 전체 다시 계산했어요", "/admin/sellers");
}

// ---------------------------------------------------------------- 상품문의·1:1 문의·FAQ

export async function answerInquiryAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => answerProductInquiry(id, str(f, "answer")), "답변을 등록했어요", "/admin/inquiries");
}

export async function answerCsAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(() => answerCs(id, str(f, "answer")), "답변을 등록했어요. 회원에게 알림이 가요", "/admin/cs");
}

export async function saveFaqAction(f: FormData) {
  await requireAdmin();
  const id = optInt(f, "id");
  await flashRedirect(
    () => saveFaq(id, str(f, "category"), str(f, "question"), str(f, "answer"), int(f, "sortOrder", 0)),
    id == null ? "FAQ를 추가했어요" : "FAQ를 고쳤어요",
    "/admin/faq",
  );
}

export async function deleteFaqAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => deleteFaq(id), "FAQ를 지웠어요", "/admin/faq");
}
