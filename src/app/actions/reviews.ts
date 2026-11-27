"use server";

import { requireMe } from "@/lib/auth";
import { flashRedirect, int } from "@/lib/form-action";
import { deleteReview, editReview, reviewInput, writeReview } from "@/lib/my-reviews";

export async function writeReviewAction(f: FormData) {
  const me = await requireMe();
  const orderItemId = int(f, "orderItemId");
  await flashRedirect(() => writeReview(me.id, orderItemId, reviewInput(f)), "리뷰를 등록했어요. 고마워요!", "/my/reviews?tab=written", `/my/reviews/new?orderItem=${orderItemId}`);
}

export async function editReviewAction(reviewId: number, f: FormData) {
  const me = await requireMe();
  await flashRedirect(() => editReview(me.id, reviewId, reviewInput(f)), "리뷰를 수정했어요", "/my/reviews?tab=written", `/my/reviews/${reviewId}/edit`);
}

export async function deleteReviewAction(reviewId: number) {
  const me = await requireMe();
  await flashRedirect(() => deleteReview(me.id, reviewId), "리뷰를 삭제했어요", "/my/reviews?tab=written");
}
