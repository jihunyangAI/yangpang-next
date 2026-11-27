/** 주문(상품) 상태 (Java OrderStatus) */
export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "입금대기",
  PAID: "결제완료",
  PREPARING: "상품준비중",
  SHIPPED: "출고완료",
  IN_TRANSIT: "배송중",
  DELIVERED: "배송완료",
  CONFIRMED: "구매확정",
  RETURN_REQUESTED: "반품 신청",
  RETURN_PICKING_UP: "반품 회수중",
  RETURN_PICKED_UP: "반품 회수완료",
  EXCHANGE_REQUESTED: "교환 신청",
  EXCHANGE_PICKING_UP: "교환 회수중",
  RETURNED: "반품완료",
  CANCELED: "주문취소",
  PAYMENT_FAILED: "결제실패",
};

export const statusLabel = (s: string) => ORDER_STATUS_LABEL[s] ?? s;

/** 진행 단계 (끝난 상태는 -1). 주문 전체 상태 = 진행 중인 상품 중 가장 작은 단계 */
export function step(s: string): number {
  switch (s) {
    case "PENDING_PAYMENT":
      return 0;
    case "PAID":
      return 1;
    case "PREPARING":
      return 2;
    case "SHIPPED":
      return 3;
    case "IN_TRANSIT":
      return 4;
    case "DELIVERED":
      return 5;
    case "CONFIRMED":
      return 6;
    case "RETURN_REQUESTED":
    case "RETURN_PICKING_UP":
    case "RETURN_PICKED_UP":
      return 7;
    case "EXCHANGE_REQUESTED":
    case "EXCHANGE_PICKING_UP":
      return 8;
    default:
      return -1;
  }
}

export const isActive = (s: string) => step(s) >= 0;
export const isInClaim = (s: string) => step(s) === 7 || step(s) === 8;

export function nextOf(s: string): string | null {
  switch (s) {
    case "PAID":
      return "PREPARING";
    case "PREPARING":
      return "SHIPPED";
    case "SHIPPED":
      return "IN_TRANSIT";
    case "IN_TRANSIT":
      return "DELIVERED";
    case "DELIVERED":
      return "CONFIRMED";
    default:
      return null;
  }
}

/** 주문 상태 다시 계산: 진행 중인 상품 중 가장 늦은 단계, 모두 끝났으면 반품완료 > 취소 > 결제실패 */
export function orderStatusOf(itemStatuses: string[]): string {
  const active = itemStatuses.filter(isActive);
  if (active.length > 0) return active.reduce((a, b) => (step(b) < step(a) ? b : a));
  if (itemStatuses.includes("RETURNED")) return "RETURNED";
  if (itemStatuses.includes("CANCELED")) return "CANCELED";
  return "PAYMENT_FAILED";
}

export const PAYMENT_METHODS = [
  ["YANGPAY", "양페이"],
  ["CARD", "신용·체크카드"],
  ["PHONE", "휴대폰 결제"],
  ["BANK", "무통장입금(가상계좌)"],
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number][0];
export const methodLabel = (m: string) => PAYMENT_METHODS.find(([k]) => k === m)?.[1] ?? m;
