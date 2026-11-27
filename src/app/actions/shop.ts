"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { now } from "@/lib/clock";
import { run, runAuthed } from "@/lib/action";
import { addForCurrentUser, cartCount } from "@/lib/cart";
import { downloadCoupon, isIssuable, specOf, appliesTo, benefitText } from "@/lib/coupons";
import { categoryAncestors } from "@/lib/categories";
import { getMe } from "@/lib/auth";
import { otherOffers } from "@/lib/product-detail";
import { askInquiry, deleteInquiry, markHelpful, productInquiries, reportReview, reviewList, reviewSummary, type ReviewSort } from "@/lib/reviews";
import { recordProductEvent } from "@/lib/events";

/** 장바구니 담기 (상품 상세·다른 판매자·재구매 등) */
export async function addToCartAction(vendorItemId: number, quantity: number) {
  return run(async () => {
    await addForCurrentUser(vendorItemId, Math.max(1, Math.floor(quantity) || 1));
    revalidatePath("/", "layout");
    return { count: await cartCount() };
  });
}

/** 찜하기·해제 (찜한 순간 가격·품절 여부를 기억 → 이보다 싸지거나 재입고되면 알림) */
export async function toggleWishAction(productId: number, back: string) {
  return runAuthed(back, async (me) => {
    const del = await sql`delete from wishlist where member_id = ${me.id} and product_id = ${productId}`;
    if (del.count > 0) return { wished: false };
    await sql`insert into wishlist(member_id, product_id, created_at, notified_price, was_sold_out)
      select ${me.id}, id, ${await now()}, rep_sale_price, sold_out from product where id = ${productId} on conflict do nothing`;
    await recordProductEvent(me.id, "WISH", productId);
    return { wished: true };
  });
}

export type CouponCardData = {
  id: number;
  name: string;
  kind: string;
  benefit: string;
  minOrderAmount: number;
  validDays: number;
  remaining: number | null;
  owned: boolean;
};

/** 받을 수 있는 쿠폰 (productId가 있으면 그 상품에 쓸 수 있는 것만) */
export async function downloadableCoupons(productId: number | null): Promise<CouponCardData[]> {
  const t = await now();
  const me = await getMe();
  const rows = await sql`select * from coupon where active and downloadable order by id desc`;
  let path: Set<number> | null = null;
  if (productId != null) {
    const p = (await sql`select category_id from product where id = ${productId}`)[0];
    path = p ? ((await categoryAncestors()).get(p.category_id) ?? new Set()) : new Set();
  }
  const owned = me ? new Set((await sql`select coupon_id from member_coupon where member_id = ${me.id}`).map((r) => r.coupon_id as number)) : new Set<number>();
  return rows
    .filter((c) => isIssuable(c as never, t))
    .filter((c) => productId == null || appliesTo(specOf(c), productId, path!))
    .map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.coupon_type,
      benefit: benefitText(specOf(c)),
      minOrderAmount: c.min_order_amount,
      validDays: c.valid_days,
      remaining: c.total_quantity == null ? null : c.total_quantity - c.issued_count,
      owned: owned.has(c.id),
    }));
}

export async function downloadCouponAction(couponId: number, back: string) {
  return runAuthed(back, async (me) => {
    await downloadCoupon(me.id, couponId);
    return null;
  });
}

export async function otherOffersAction(itemId: number) {
  return otherOffers(itemId);
}

// ---------------------------------------------------------------- 리뷰·문의

export async function loadReviews(productId: number, sort: ReviewSort, rating: number, photo: boolean, q: string, page: number) {
  const me = await getMe();
  if (rating < 0 || rating > 5) rating = 0;
  const [list, summary] = await Promise.all([
    reviewList(productId, sort, rating, photo, q, page, me?.id ?? null),
    page === 1 ? reviewSummary(productId) : Promise.resolve(null),
  ]);
  return { list, summary };
}

export async function helpfulAction(reviewId: number, back: string) {
  return runAuthed(back, async (me) => ({ count: await markHelpful(me.id, reviewId) }));
}

export async function reportAction(reviewId: number, back: string) {
  return runAuthed(back, async (me) => {
    await reportReview(me.id, reviewId);
    return null;
  }, "신고가 접수되었어요");
}

export async function loadInquiries(productId: number, page: number) {
  const me = await getMe();
  return { ...(await productInquiries(productId, page, me?.id ?? null)), loggedIn: me != null, viewerId: me?.id ?? null };
}

export async function askInquiryAction(productId: number, type: string, content: string, secret: boolean, back: string) {
  return runAuthed(back, async (me) => {
    await askInquiry(me.id, productId, type, content, secret);
    return null;
  }, "문의를 남겼어요. 답변이 달리면 여기에서 볼 수 있어요");
}

export async function deleteInquiryAction(inquiryId: number, back: string) {
  return runAuthed(back, async (me) => {
    await deleteInquiry(me.id, inquiryId);
    return null;
  });
}
