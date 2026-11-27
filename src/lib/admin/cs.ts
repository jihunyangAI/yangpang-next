import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { BusinessError } from "../flash";
import { notify } from "../notifications";
import { CS_CATEGORIES } from "../cs";

/** 관리자 상품문의·1:1 문의·FAQ (Java AdminInquiryController, AdminCsController, CsService, InquiryService) */

// ------------------------------------------------------------------ 상품문의

/** 답변 대기(오래된 순) 또는 전체(최신 순), 50개 */
export async function adminProductInquiries(all: boolean) {
  const [rows, count] = await Promise.all([
    all
      ? sql`select * from product_inquiry order by created_at desc limit 50`
      : sql`select * from product_inquiry where answer is null order by created_at asc limit 50`,
    all ? sql`select count(*)::int n from product_inquiry` : sql`select count(*)::int n from product_inquiry where answer is null`,
  ]);
  return { inquiries: rows, total: count[0].n as number };
}

/** 운영자 답변 (이미 답변된 문의도 고칠 수 있음, Java InquiryService.answer) */
export async function answerProductInquiry(id: number, text: string) {
  if (text == null || text.trim() === "") throw new BusinessError("답변을 입력해 주세요");
  const t = text.trim().slice(0, 2000);
  const r = await sql`update product_inquiry set answer = ${t}, answered_by = 'ADMIN', answer_seller_id = null, answered_at = ${await now()}
    where id = ${id} returning id`;
  if (r.length === 0) throw new BusinessError("문의가 없어요");
}

// ------------------------------------------------------------------ 1:1 문의

function text(s: string | null | undefined, max: number, message: string): string {
  if (s == null || s.trim() === "") throw new BusinessError(message);
  const t = s.trim();
  if (t.length > max) throw new BusinessError(`${max}자까지 쓸 수 있어요`);
  return t;
}

export async function csForAdmin(status: string) {
  const answered = status === "ANSWERED";
  return sql`select q.id, q.member_id, m.email member_email, q.category, o.order_no, q.title, q.content, q.status, q.answer, q.answered_at, q.created_at
    from cs_inquiry q join member m on m.id = q.member_id left join orders o on o.id = q.order_id
    ${answered ? sql`where q.status = 'ANSWERED' order by q.answered_at desc` : sql`where q.status = 'WAITING' order by q.created_at`} limit 100`;
}

export async function answerCs(id: number, answer: string) {
  const a = text(answer, 2000, "답변을 입력해 주세요");
  if (a.length < 5) throw new BusinessError("답변을 5자 이상 적어 주세요");
  const done = await sql`update cs_inquiry set status = 'ANSWERED', answer = ${a}, answered_at = ${await now()}
    where id = ${id} and status = 'WAITING' returning member_id, title`;
  if (done.length === 0) throw new BusinessError("이미 답변했거나 없는 문의예요");
  await notify(done[0].member_id, "ORDER", "1:1 문의에 답변이 달렸어요", done[0].title, `/cs/inquiries/${id}`, null);
}

// ------------------------------------------------------------------ FAQ

/** 분류 순서(Java enum 순서) → 정렬 순서 */
export async function adminFaqs() {
  const rows = await sql`select * from faq`;
  const order = (c: string) => CS_CATEGORIES.findIndex(([k]) => k === c);
  return [...rows].sort((a, b) => order(a.category) - order(b.category) || a.sort_order - b.sort_order);
}

export async function saveFaq(id: number | null, category: string, question: string, answer: string, sortOrder: number) {
  const q = text(question, 200, "질문을 입력해 주세요");
  const a = text(answer, 4000, "답변을 입력해 주세요");
  if (!CS_CATEGORIES.some(([k]) => k === category)) throw new BusinessError("분류를 골라 주세요");
  if (id == null) {
    await sql`insert into faq(category, question, answer, sort_order) values (${category}, ${q}, ${a}, ${sortOrder})`;
  } else if ((await sql`update faq set category = ${category}, question = ${q}, answer = ${a}, sort_order = ${sortOrder} where id = ${id} returning id`).length === 0) {
    throw new BusinessError("FAQ를 찾을 수 없어요");
  }
}

export async function deleteFaq(id: number) {
  await sql`delete from faq where id = ${id}`;
}
