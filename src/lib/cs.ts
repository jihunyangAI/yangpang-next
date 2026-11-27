import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";

/** 고객센터 FAQ · 1:1 문의 (Java CsService 회원 쪽) */
export const CS_CATEGORIES: [string, string][] = [
  ["ORDER", "주문·결제"],
  ["DELIVERY", "배송"],
  ["CLAIM", "취소·반품·교환"],
  ["PLUS", "양팡플러스·정기배송"],
  ["BENEFIT", "쿠폰·캐시"],
  ["ACCOUNT", "회원·계정"],
  ["SELLER", "판매자"],
  ["ETC", "기타"],
];
export const csCategoryLabel = (c: string) => CS_CATEGORIES.find(([k]) => k === c)?.[1] ?? c;
export const isCsCategory = (c: unknown): c is string => typeof c === "string" && CS_CATEGORIES.some(([k]) => k === c);

/** 분류·검색어로 FAQ (검색어는 질문·답변에서 찾는다) */
export async function faqs(category: string | null, query: string | null) {
  const words = query && query.trim() ? query.trim().toLowerCase().split(/\s+/) : [];
  const conds = [
    category ? sql`and category = ${category}` : sql``,
    ...words.map((w) => sql`and lower(question || ' ' || answer) like ${"%" + w.replaceAll("%", "").replaceAll("_", "") + "%"}`),
  ];
  const where = conds.reduce((a, b) => sql`${a} ${b}`, sql``);
  const popular = category == null && words.length === 0;
  return sql`select id, category, question, answer, sort_order, view_count from faq where true ${where}
    order by ${popular ? sql`view_count desc, ` : sql``} category, sort_order, id`;
}

export async function faqViewed(id: number) {
  await sql`update faq set view_count = view_count + 1 where id = ${id}`;
}

function text(s: string | null | undefined, max: number, message: string) {
  if (s == null || s.trim() === "") throw new BusinessError(message);
  const t = s.trim();
  if (t.length > max) throw new BusinessError(`${max}자까지 쓸 수 있어요`);
  return t;
}

export async function askCs(memberId: number, category: string | null, orderNo: string | null, title: string, content: string): Promise<number> {
  if (!isCsCategory(category)) throw new BusinessError("문의 유형을 골라 주세요");
  const t = text(title, 60, "제목을 입력해 주세요");
  const c = text(content, 2000, "내용을 입력해 주세요");
  if (c.length < 10) throw new BusinessError("내용을 10자 이상 적어 주세요");
  let orderId: number | null = null;
  if (orderNo && orderNo.trim()) {
    orderId = (await sql`select id from orders where order_no = ${orderNo} and member_id = ${memberId}`)[0]?.id ?? null;
    if (orderId == null) throw new BusinessError("내 주문만 고를 수 있어요");
  }
  const [{ n }] = await sql`select count(*)::int n from cs_inquiry where member_id = ${memberId} and status = 'WAITING'`;
  if (n >= 5) throw new BusinessError("답변을 기다리는 문의가 5건 있어요. 답변을 받은 뒤 다시 문의해 주세요");
  const [r] = await sql`insert into cs_inquiry(member_id, category, order_id, title, content, created_at)
    values (${memberId}, ${category}, ${orderId}, ${t}, ${c}, ${await now()}) returning id`;
  return r.id;
}

const INQUIRY_SELECT = sql`select q.id, q.member_id, m.email member_email, q.category, o.order_no, q.title, q.content, q.status, q.answer, q.answered_at, q.created_at
  from cs_inquiry q join member m on m.id = q.member_id left join orders o on o.id = q.order_id`;

export async function myCsInquiries(memberId: number) {
  return sql`${INQUIRY_SELECT} where q.member_id = ${memberId} order by q.created_at desc limit 50`;
}

export async function myCsInquiry(memberId: number, id: number) {
  return (await sql`${INQUIRY_SELECT} where q.member_id = ${memberId} and q.id = ${id}`)[0] ?? null;
}

/** 문의 화면의 "관련 주문" 선택지 */
export async function csOrderOptions(memberId: number) {
  return sql`select o.order_no, to_char(o.ordered_at at time zone 'Asia/Seoul', 'MM.DD') || ' · ' ||
      (select min(product_name) from order_item where order_id = o.id) ||
      case when (select count(*) from order_item where order_id = o.id) > 1
           then ' 외 ' || ((select count(*) from order_item where order_id = o.id) - 1) || '건' else '' end as label
    from orders o where o.member_id = ${memberId} order by o.ordered_at desc limit 20`;
}
