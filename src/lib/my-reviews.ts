import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { categoryPath } from "./categories";
import { questionsFor, readSurvey, recalculateProductRating, writeSurvey } from "./reviews";
import { advanceItem } from "./orders";
import { earnCashOnce, REVIEW_PHOTO_CASH, REVIEW_TEXT_CASH } from "./cash";
import { refreshProducts } from "./product-summary";

/** 마이양팡 리뷰 관리·작성 (Java MyReviewController + ReviewService write/edit/delete) */
export const MIN_CONTENT = 10;
export const MAX_CONTENT = 2000;
export const MAX_PHOTOS = 3;

export type ReviewInput = { rating: number; headline: string | null; content: string; survey: Record<string, string>; photoCount: number };

/** 폼 값 → 입력 ("s:질문" 이름이 맞춤 평가) */
export function reviewInput(f: FormData): ReviewInput {
  const pi = (k: string) => {
    const n = parseInt(String(f.get(k) ?? "").trim(), 10);
    return Number.isFinite(n) ? n : 0;
  };
  const survey: Record<string, string> = {};
  for (const [k, v] of f.entries()) {
    if (k.startsWith("s:") && typeof v === "string" && v.trim() !== "") survey[k.slice(2)] = v;
  }
  if (Object.keys(survey).length > 5) throw new BusinessError("맞춤 평가 값이 올바르지 않아요");
  return { rating: pi("rating"), headline: (f.get("headline") as string | null) ?? null, content: String(f.get("content") ?? ""), survey, photoCount: pi("photoCount") };
}

function validate(i: ReviewInput) {
  if (i.rating < 1 || i.rating > 5) throw new BusinessError("별점을 선택해 주세요");
  const c = (i.content ?? "").trim();
  if (c.length < MIN_CONTENT) throw new BusinessError(`리뷰 내용을 ${MIN_CONTENT}자 이상 써 주세요`);
  if (c.length > MAX_CONTENT) throw new BusinessError(`리뷰는 ${MAX_CONTENT}자까지 쓸 수 있어요`);
  if (i.photoCount < 0 || i.photoCount > MAX_PHOTOS) throw new BusinessError(`사진은 ${MAX_PHOTOS}장까지예요`);
}

const trimTo = (s: string | null, max: number) => {
  if (s == null || s.trim() === "") return null;
  const t = s.trim();
  return t.length > max ? t.slice(0, max) : t;
};

/** 리뷰 쓸 수 있는 주문 상품 (배송완료·구매확정 중 리뷰가 없는 것) */
export async function reviewable(memberId: number, limit = 50) {
  return sql`select i.* from order_item i join orders o on o.id = i.order_id
    where o.member_id = ${memberId} and i.status in ('DELIVERED', 'CONFIRMED')
      and not exists (select 1 from review r where r.order_item_id = i.id)
    order by i.status_changed_at desc limit ${limit}`;
}

export async function myReviews(memberId: number, limit = 50) {
  return sql`select * from review where member_id = ${memberId} order by created_at desc limit ${limit}`;
}

export async function myOrderItem(memberId: number, orderItemId: number) {
  const r = await sql`select i.*, o.member_id from order_item i join orders o on o.id = i.order_id where i.id = ${orderItemId} and o.member_id = ${memberId}`;
  return r[0] ?? null;
}

export async function myReview(memberId: number, reviewId: number) {
  const r = await sql`select * from review where id = ${reviewId} and member_id = ${memberId}`;
  return r[0] ?? null;
}

/** 상품의 대분류 이름 → 맞춤 평가 질문 */
export async function surveyQuestions(productId: number) {
  const p = (await sql`select category_id from product where id = ${productId}`)[0];
  if (!p) return [];
  const path = await categoryPath(p.category_id);
  return questionsFor(path[0]?.name ?? "");
}

export { readSurvey };

export async function writeReview(memberId: number, orderItemId: number, i: ReviewInput) {
  const item = await myOrderItem(memberId, orderItemId);
  if (!item) throw new BusinessError("주문한 상품이 아니에요");
  if (item.status !== "DELIVERED" && item.status !== "CONFIRMED") throw new BusinessError("배송이 완료된 상품만 리뷰를 쓸 수 있어요");
  if ((await sql`select 1 from review where order_item_id = ${orderItemId}`).length > 0) throw new BusinessError("이미 리뷰를 쓴 상품이에요");
  validate(i);
  const t = await now();
  try {
    await sql`insert into review(product_id, order_item_id, member_id, rating, headline, content, survey, option_text, photo_count, status, created_at, updated_at)
      values (${item.product_id}, ${item.id}, ${memberId}, ${i.rating}, ${trimTo(i.headline, 60)}, ${i.content.trim()}, ${writeSurvey(i.survey)},
              ${item.option_text}, ${i.photoCount}, 'VISIBLE', ${t}, ${t})`;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new BusinessError("이미 리뷰를 쓴 상품이에요");
    throw e;
  }
  if (item.status === "DELIVERED") await advanceItem(item.id, "DELIVERED", "MEMBER", "리뷰 작성으로 구매확정");
  // 리뷰 적립 (사진 리뷰는 더 많이)
  await earnCashOnce(memberId, i.photoCount > 0 ? REVIEW_PHOTO_CASH : REVIEW_TEXT_CASH, "EARN_REVIEW", item.order_id, "리뷰 작성 적립 · " + item.product_name);
  await recalculateProductRating(item.product_id);
  await refreshProducts([item.product_id]);
}

export async function editReview(memberId: number, reviewId: number, i: ReviewInput) {
  const r = await myReview(memberId, reviewId);
  if (!r) throw new BusinessError("내 리뷰가 아니에요");
  validate(i);
  await sql`update review set rating = ${i.rating}, headline = ${trimTo(i.headline, 60)}, content = ${i.content.trim()},
    survey = ${writeSurvey(i.survey)}, photo_count = ${i.photoCount}, updated_at = ${await now()} where id = ${reviewId}`;
  await recalculateProductRating(r.product_id);
  await refreshProducts([r.product_id]);
}

export async function deleteReview(memberId: number, reviewId: number) {
  const r = await myReview(memberId, reviewId);
  if (!r) throw new BusinessError("내 리뷰가 아니에요");
  await sql`delete from review where id = ${reviewId}`;
  await recalculateProductRating(r.product_id);
  await refreshProducts([r.product_id]);
}
