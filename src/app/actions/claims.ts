"use server";

import { requireMe } from "@/lib/auth";
import { BusinessError } from "@/lib/flash";
import { flashRedirect, optInt, optStr, str } from "@/lib/form-action";
import { cancelOrder, CLAIM_TYPE_LABEL, requestExchange, requestReturn, withdrawClaim } from "@/lib/claims";

/** 취소·반품·교환 신청 */
export async function claimAction(orderNo: string, f: FormData) {
  const me = await requireMe();
  const type = str(f, "type");
  const items = f.getAll("items").map((v) => Number(v)).filter((n) => Number.isFinite(n));
  const reason = optStr(f, "reason");
  const detail = optStr(f, "detail");
  const pickup = str(f, "pickup") || "DOOR";
  await flashRedirect(
    async () => {
      if (reason == null) throw new BusinessError("사유를 선택해 주세요");
      if (type === "CANCEL") return cancelOrder(me.id, orderNo, items, reason, detail);
      if (type === "RETURN") return requestReturn(me.id, me.isPlus, orderNo, items, reason, detail, pickup);
      if (type === "EXCHANGE") {
        if (items.length !== 1) throw new BusinessError("교환할 상품 하나를 선택해 주세요");
        const ex = optInt(f, "exchangeVendorItemId");
        if (ex == null) throw new BusinessError("교환받을 옵션을 선택해 주세요");
        return requestExchange(me.id, me.isPlus, orderNo, items[0], ex, reason, detail, pickup);
      }
      throw new BusinessError("신청 종류가 올바르지 않아요");
    },
    `${CLAIM_TYPE_LABEL[type] ?? ""} 신청이 접수되었어요`,
    (claimNo) => `/my/claims/${claimNo}`,
  );
}

export async function withdrawClaimAction(claimNo: string) {
  const me = await requireMe();
  await flashRedirect(() => withdrawClaim(me.id, claimNo), "신청을 철회했어요", `/my/claims/${claimNo}`);
}
