import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { categoryPath } from "./categories";
import { maskName } from "./format";

/** 상품 상세의 리뷰·문의 (Java ReviewViewService, ReviewService 일부, InquiryService) */
export const REVIEW_PAGE_SIZE = 5;
export const REVIEW_SORTS = [
  ["BEST", "베스트순"],
  ["LATEST", "최신순"],
  ["HIGH", "평점 높은순"],
  ["LOW", "평점 낮은순"],
] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number][0];

export type SurveyQuestion = { name: string; choices: string[] };
const DELIVERY_Q: SurveyQuestion = { name: "배송", choices: ["빨라요", "보통이에요", "느려요"] };

/** 카테고리별 맞춤 평가 항목 (대분류 이름 기준) */
export function questionsFor(top: string | null | undefined): SurveyQuestion[] {
  const c = top ?? "";
  const qs: SurveyQuestion[] = [];
  if (c.startsWith("패션")) {
    qs.push({ name: "사이즈", choices: ["작아요", "잘 맞아요", "커요"] });
    qs.push({ name: "색상", choices: ["화면과 같아요", "조금 달라요", "많이 달라요"] });
  } else if (c.startsWith("신선")) {
    qs.push({ name: "신선도", choices: ["아주 신선해요", "보통이에요", "아쉬워요"] });
    qs.push({ name: "맛", choices: ["맛있어요", "보통이에요", "별로예요"] });
  } else if (c.startsWith("식품") || c.startsWith("헬스")) {
    qs.push({ name: "맛", choices: ["맛있어요", "보통이에요", "별로예요"] });
  } else if (c.startsWith("뷰티")) {
    qs.push({ name: "피부 자극", choices: ["순해요", "보통이에요", "자극 있어요"] });
  } else if (c.startsWith("가전")) {
    qs.push({ name: "성능", choices: ["만족해요", "보통이에요", "불만족해요"] });
  } else {
    qs.push({ name: "품질", choices: ["좋아요", "보통이에요", "아쉬워요"] });
  }
  qs.push(DELIVERY_Q);
  return qs;
}

export function readSurvey(json: string | null | undefined): Record<string, string> {
  if (!json) return {};
  const out: Record<string, string> = {};
  const re = /"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  const un = (s: string) => s.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  while ((m = re.exec(json))) out[un(m[1])] = un(m[2]);
  return out;
}

export function writeSurvey(values: Record<string, string>): string | null {
  const e = Object.entries(values);
  if (e.length === 0) return null;
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return "{" + e.map(([k, v]) => `"${esc(k)}":"${esc(v)}"`).join(",") + "}";
}

export const reviewPhotoUrl = (reviewId: number, n: number) => `/images/reviews/${reviewId}/${n}.svg`;

export async function reviewSummary(productId: number) {
  const p = (await sql`select category_id, rating_avg from product where id = ${productId}`)[0];
  if (!p) return null;
  const dist = new Map<number, number>();
  for (const r of await sql`select rating, count(*)::int n from review where product_id = ${productId} and status = 'VISIBLE' group by rating`) dist.set(r.rating, r.n);
  const total = [...dist.values()].reduce((a, b) => a + b, 0);
  const bars = [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: dist.get(s) ?? 0, percent: total === 0 ? 0 : Math.round(((dist.get(s) ?? 0) * 100) / total) }));
  const top = (await categoryPath(p.category_id))[0]?.name ?? "";
  const answers = (await sql`select survey from review where product_id = ${productId} and status = 'VISIBLE' and survey is not null`).map((r) => readSurvey(r.survey));
  const surveys: { question: string; choices: { label: string; percent: number; top: boolean }[] }[] = [];
  for (const q of questionsFor(top)) {
    const counts = new Map<string, number>();
    for (const a of answers) {
      const v = a[q.name];
      if (v && q.choices.includes(v)) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    const n = [...counts.values()].reduce((a, b) => a + b, 0);
    if (n === 0) continue;
    let best: string | null = null;
    let bestN = -1;
    for (const [k, v] of counts) if (v > bestN) ((best = k), (bestN = v));
    surveys.push({ question: q.name, choices: q.choices.map((c) => ({ label: c, percent: Math.round(((counts.get(c) ?? 0) * 100) / n), top: c === best })) });
  }
  const photos = (await sql`select id from review where product_id = ${productId} and status = 'VISIBLE' and photo_count > 0
    order by created_at desc, id desc limit 8`).map((r) => ({ reviewId: r.id as number, url: reviewPhotoUrl(r.id, 1) }));
  return { average: Number(p.rating_avg).toFixed(1), averageNum: Number(p.rating_avg), total, bars, surveys, photos };
}

export type ReviewItem = {
  id: number;
  reviewer: string;
  rating: number;
  headline: string | null;
  content: string;
  survey: Record<string, string>;
  optionText: string | null;
  photos: string[];
  helpfulCount: number;
  sponsored: boolean;
  verified: boolean;
  sellerReply: string | null;
  createdAt: string;
  mine: boolean;
};

export async function reviewList(productId: number, sort: ReviewSort, rating: number, photoOnly: boolean, keyword: string, page: number, viewerId: number | null) {
  const kw = (keyword ?? "").trim().toLowerCase();
  const like = "%" + kw + "%";
  const order =
    sort === "LATEST" ? sql`r.created_at desc, r.id desc` : sort === "HIGH" ? sql`r.rating desc, r.id desc` : sort === "LOW" ? sql`r.rating asc, r.id desc` : sql`r.helpful_count desc, r.id desc`;
  const where = sql`r.product_id = ${productId} and r.status = 'VISIBLE'
    and (${rating} = 0 or r.rating = ${rating}) and (${!photoOnly} or r.photo_count > 0)
    and (${kw} = '' or lower(r.content) like ${like} or lower(coalesce(r.headline, '')) like ${like})`;
  const [rows, count] = await Promise.all([
    sql`select r.*, m.name as member_name from review r left join member m on m.id = r.member_id where ${where}
        order by ${order} offset ${(Math.max(1, page) - 1) * REVIEW_PAGE_SIZE} limit ${REVIEW_PAGE_SIZE}`,
    sql`select count(*)::int n from review r where ${where}`,
  ]);
  const total = count[0].n as number;
  const items: ReviewItem[] = rows.map((r) => ({
    id: r.id,
    reviewer: r.member_name == null ? "탈퇴회원" : maskName(r.member_name),
    rating: r.rating,
    headline: r.headline,
    content: r.content,
    survey: readSurvey(r.survey),
    optionText: r.option_text,
    photos: Array.from({ length: r.photo_count }, (_, i) => reviewPhotoUrl(r.id, i + 1)),
    helpfulCount: r.helpful_count,
    sponsored: r.sponsored,
    verified: r.order_item_id != null,
    sellerReply: r.seller_reply,
    createdAt: new Date(r.created_at).toISOString(),
    mine: viewerId != null && viewerId === r.member_id,
  }));
  return { items, hasNext: page * REVIEW_PAGE_SIZE < total, page, total };
}

export async function markHelpful(memberId: number, reviewId: number): Promise<number> {
  const r = (await sql`select member_id, helpful_count from review where id = ${reviewId}`)[0];
  if (!r) throw new BusinessError("리뷰가 없어요");
  if (r.member_id === memberId) throw new BusinessError("내 리뷰에는 누를 수 없어요");
  const added = await sql`insert into review_helpful(review_id, member_id) values (${reviewId}, ${memberId}) on conflict do nothing`;
  if (added.count === 0) throw new BusinessError("이미 도움이 돼요를 눌렀어요");
  await sql`update review set helpful_count = helpful_count + 1 where id = ${reviewId}`;
  return r.helpful_count + 1;
}

export async function recalculateProductRating(productId: number, db = sql) {
  await db`update product p set
    rating_avg = coalesce((select round(avg(rating)::numeric, 1) from review r where r.product_id = p.id and r.status = 'VISIBLE'), 0),
    review_count = (select count(*) from review r where r.product_id = p.id and r.status = 'VISIBLE')
    where p.id = ${productId}`;
}

/** 신고 5번이면 숨김 */
export async function reportReview(memberId: number, reviewId: number) {
  const r = (await sql`select member_id, product_id from review where id = ${reviewId}`)[0];
  if (!r) throw new BusinessError("리뷰가 없어요");
  if (r.member_id === memberId) throw new BusinessError("내 리뷰는 신고할 수 없어요");
  await sql`update review set report_count = report_count + 1, status = case when report_count + 1 >= 5 then 'HIDDEN' else status end where id = ${reviewId}`;
  await recalculateProductRating(r.product_id);
}

// ---------------------------------------------------------------- 상품문의

export const INQUIRY_TYPES = [
  ["PRODUCT", "상품"],
  ["DELIVERY", "배송"],
  ["RETURN", "반품·교환"],
  ["ETC", "기타"],
] as const;
export const inquiryTypeLabel = (t: string) => INQUIRY_TYPES.find(([k]) => k === t)?.[1] ?? t;

export async function productInquiries(productId: number, page: number, viewerId: number | null) {
  const size = 5;
  const [rows, count] = await Promise.all([
    sql`select q.*, m.name as member_name from product_inquiry q left join member m on m.id = q.member_id
      where q.product_id = ${productId} order by q.created_at desc offset ${(Math.max(1, page) - 1) * size} limit ${size}`,
    sql`select count(*)::int n from product_inquiry where product_id = ${productId}`,
  ]);
  const total = count[0].n as number;
  return {
    page,
    totalPages: Math.ceil(total / size),
    items: rows.map((q) => ({
      id: q.id as number,
      type: q.inquiry_type as string,
      writer: q.member_name == null ? "탈퇴회원" : maskName(q.member_name),
      memberId: q.member_id as number,
      content: q.content as string,
      secret: q.secret as boolean,
      answer: q.answer as string | null,
      answeredBySeller: q.answered_by === "SELLER",
      createdAt: new Date(q.created_at).toISOString(),
      visible: !q.secret || q.member_id === viewerId,
    })),
  };
}

export async function askInquiry(memberId: number, productId: number, type: string, content: string, secret: boolean) {
  if ((await sql`select 1 from product where id = ${productId}`).length === 0) throw new BusinessError("상품이 없어요");
  const c = (content ?? "").trim();
  if (c.length < 5) throw new BusinessError("문의 내용을 5자 이상 써 주세요");
  if (c.length > 1000) throw new BusinessError("문의는 1000자까지 쓸 수 있어요");
  const t = INQUIRY_TYPES.some(([k]) => k === type) ? type : "PRODUCT";
  await sql`insert into product_inquiry(product_id, member_id, inquiry_type, content, secret, created_at)
    values (${productId}, ${memberId}, ${t}, ${c}, ${secret}, ${await now()})`;
}

export async function deleteInquiry(memberId: number, inquiryId: number): Promise<number> {
  const q = (await sql`select product_id, member_id, answer from product_inquiry where id = ${inquiryId}`)[0];
  if (!q || q.member_id !== memberId) throw new BusinessError("내 문의가 아니에요");
  if (q.answer != null) throw new BusinessError("답변이 달린 문의는 지울 수 없어요");
  await sql`delete from product_inquiry where id = ${inquiryId}`;
  return q.product_id;
}
