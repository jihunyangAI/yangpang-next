import { addDays, atKst, kstDate } from "../kst";

/**
 * 배송 진행 타임라인 (Java DeliveryTimeline, 순수 계산).
 * 결제완료 --30분--> 상품준비중 --2시간--> 출고완료 --3시간--> 배송중
 *   --(도착 예정일 14시, 프레시는 06시)--> 배송완료 --7일--> 구매확정(자동)
 * 상품 20개 중 1개꼴(id % 20 == 7)은 하루 늦게 도착한다 (지연 시뮬레이션, 설치 상품 제외).
 */
const MIN = 60_000;
const H = 3_600_000;

export type TimelineItem = { id: number; status: string; statusChangedAt: Date; deliveryType: string; promisedDate: string | null; deliveredAt: Date | null };

export const isDelayed = (itemId: number) => itemId % 20 === 7;

export function deliveryTime(item: TimelineItem): Date {
  let date = item.promisedDate ?? addDays(kstDate(item.statusChangedAt), 1);
  if (isDelayed(item.id) && item.deliveryType !== "INSTALL") date = addDays(date, 1);
  return atKst(date, item.deliveryType === "FRESH" ? 6 : 14);
}

export function nextDueAt(item: TimelineItem): Date | null {
  const t = item.statusChangedAt.getTime();
  switch (item.status) {
    case "PAID":
      return new Date(t + 30 * MIN);
    case "PREPARING":
      return new Date(t + 2 * H);
    case "SHIPPED":
      return new Date(t + 3 * H);
    case "IN_TRANSIT":
      return new Date(Math.max(t + H, deliveryTime(item).getTime()));
    case "DELIVERED":
      return new Date((item.deliveredAt ?? item.statusChangedAt).getTime() + 7 * 86_400_000);
    default:
      return null;
  }
}

export function isDue(item: TimelineItem, now: Date): boolean {
  const due = nextDueAt(item);
  return due != null && now >= due;
}
