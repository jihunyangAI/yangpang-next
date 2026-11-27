import { addDays, dayOfWeek, diffDays, dowText, kstDate, kstHourMinute } from "./kst";

/** 배송 유형 (Java DeliveryType) */
export const DELIVERY_TYPES = ["YANGPANG", "FRESH", "FULFILLMENT", "SELLER", "GLOBAL", "INSTALL"] as const;
export type DeliveryType = (typeof DELIVERY_TYPES)[number];

export const DELIVERY_LABEL: Record<DeliveryType, string> = {
  YANGPANG: "양팡배송",
  FRESH: "양팡프레시",
  FULFILLMENT: "판매자양팡",
  SELLER: "판매자배송",
  GLOBAL: "양팡직구",
  INSTALL: "양팡설치",
};

/** 양팡 물류로 배송되는지 (무료배송 기준이 양팡 정책을 따름) */
export function isYangpangLogistics(t: string): boolean {
  return t === "YANGPANG" || t === "FRESH" || t === "FULFILLMENT";
}

export type Region = "METRO" | "LOCAL" | "REMOTE";
export const REGION_LABEL: Record<Region, string> = { METRO: "수도권", LOCAL: "지방", REMOTE: "도서산간" };

/**
 * 도착 예정일 (Java ArrivalEstimator).
 * - 양팡 물류: 자정 마감, 다음 날 도착 (매일 배송)
 * - 판매자배송 2일, 직구 4일, 설치 3일 (일반 택배는 일요일 도착 없음 → 월요일)
 * - 도서산간 +2일
 */
export function arrivalDate(type: string, region: Region, now: Date): string {
  const today = kstDate(now);
  let date: string;
  switch (type) {
    case "SELLER":
      date = addDays(today, 2);
      break;
    case "GLOBAL":
      date = addDays(today, 4);
      break;
    case "INSTALL":
      date = addDays(today, 3);
      break;
    default:
      date = addDays(today, 1);
  }
  if (region === "REMOTE") date = addDays(date, 2);
  if (!isYangpangLogistics(type) && dayOfWeek(date) === 0) date = addDays(date, 1);
  return date;
}

/** "내일(금)", "모레(토)", "11/23(월)" */
export function dayText(date: string, now: Date): string {
  const diff = diffDays(kstDate(now), date);
  const prefix = diff === 0 ? "오늘" : diff === 1 ? "내일" : diff === 2 ? "모레" : `${+date.slice(5, 7)}/${+date.slice(8, 10)}`;
  return `${prefix}(${dowText(date)})`;
}

/** 상품 카드·상세용 문구 (수도권 기준) */
export function arrivalLabel(type: string, now: Date, region: Region = "METRO"): string {
  const date = arrivalDate(type, region, now);
  if (region !== "METRO") return dayText(date, now) + " 도착 예정";
  switch (type) {
    case "FRESH":
      return "내일 새벽 도착 보장";
    case "YANGPANG":
    case "FULFILLMENT":
      return dayText(date, now) + " 도착 보장";
    case "INSTALL":
      return "설치일 지정 가능";
    default:
      return dayText(date, now) + " 도착 예정";
  }
}

/** 주문 마감까지 남은 시간 문구 (양팡 물류는 자정 마감). 마감이 없으면 null */
export function cutoffText(type: string, now: Date): string | null {
  if (!isYangpangLogistics(type)) return null;
  const { h: hh, m: mm } = kstHourMinute(now);
  const minutes = 24 * 60 - (hh * 60 + mm);
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  return (h > 0 ? h + "시간 " : "") + m + "분 내 주문 시";
}
