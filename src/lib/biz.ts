import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { notify } from "./notifications";
import { num } from "./format";
import { step } from "./order-status";
import { kstDate } from "./kst";

/** 비즈 회원 세금계산서 (Java TaxInvoiceService). 결제한 주문마다 한 번 요청, 1시간 뒤 모의 발행 */
const ISSUE_DELAY_MS = 3600_000;
export const TAX_STATUS_LABEL: Record<string, string> = { REQUESTED: "발행 요청", ISSUED: "발행 완료 (모의)" };

/** 요청 금액: 실제 낸 금액(카드 등 + 캐시) - 환불액 */
export const invoiceAmount = (o: { paid_amount: number; cash_used: number; refunded_amount: number }) => Math.max(0, o.paid_amount + o.cash_used - o.refunded_amount);
export const taxRequestable = (o: { status: string; paid_amount: number; cash_used: number; refunded_amount: number }) => step(o.status) >= 1 && invoiceAmount(o) > 0;
export const supplyAmount = (amount: number) => Math.floor((amount * 10) / 11);

export type BusinessInfo = { businessNo: string; companyName: string; ceoName: string; email: string };

function trimField(s: string | null | undefined, max: number, message: string) {
  if (!s || !s.trim()) throw new BusinessError(message);
  const t = s.trim();
  if (t.length > max) throw new BusinessError(`${message} (${max}자까지)`);
  return t;
}

export function validateBusiness(r: BusinessInfo): BusinessInfo {
  let no = (r.businessNo ?? "").trim();
  if (/^\d{10}$/.test(no)) no = `${no.slice(0, 3)}-${no.slice(3, 5)}-${no.slice(5)}`;
  if (!/^\d{3}-\d{2}-\d{5}$/.test(no)) throw new BusinessError("사업자등록번호 형식은 000-00-00000 이에요 (가짜 번호)");
  const companyName = trimField(r.companyName, 50, "상호를 입력해 주세요");
  const ceoName = trimField(r.ceoName, 30, "대표자 이름을 입력해 주세요");
  const email = trimField(r.email, 100, "세금계산서 받을 이메일을 입력해 주세요");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BusinessError("이메일 형식을 확인해 주세요");
  return { businessNo: no, companyName, ceoName, email };
}

export async function requestTaxInvoice(memberId: number, orderNo: string, raw: BusinessInfo) {
  const m = (await sql`select grade from member where id = ${memberId}`)[0];
  if (m?.grade !== "BIZ") throw new BusinessError("세금계산서는 비즈(사업자) 회원만 요청할 수 있어요");
  const o = (await sql`select * from orders where order_no = ${orderNo} and member_id = ${memberId}`)[0];
  if (!o) throw new BusinessError("주문을 찾을 수 없어요");
  if (!taxRequestable(o as never)) throw new BusinessError("결제가 끝난 주문만 세금계산서를 요청할 수 있어요");
  if ((await sql`select 1 from tax_invoice where order_id = ${o.id}`).length > 0) throw new BusinessError("이미 세금계산서를 요청한 주문이에요");
  const info = validateBusiness(raw);
  await sql`insert into tax_invoice(order_id, member_id, business_no, company_name, ceo_name, email, amount, status, requested_at)
    values (${o.id}, ${memberId}, ${info.businessNo}, ${info.companyName}, ${info.ceoName}, ${info.email}, ${invoiceAmount(o as never)}, 'REQUESTED', ${await now()})`;
}

export async function taxInvoiceForOrder(orderId: number) {
  return (await sql`select * from tax_invoice where order_id = ${orderId}`)[0] ?? null;
}

export async function myTaxInvoices(memberId: number) {
  return sql`select t.*, o.order_no from tax_invoice t join orders o on o.id = t.order_id where t.member_id = ${memberId} order by t.requested_at desc`;
}

export async function lastBusinessInfo(memberId: number): Promise<BusinessInfo | null> {
  const t = (await sql`select * from tax_invoice where member_id = ${memberId} order by requested_at desc limit 1`)[0];
  return t ? { businessNo: t.business_no, companyName: t.company_name, ceoName: t.ceo_name, email: t.email } : null;
}

/** 시뮬레이터: 요청 1시간 뒤 모의 발행 */
export async function issueTaxInvoicesDue(): Promise<number> {
  const t = await now();
  let n = 0;
  for (const inv of await sql`select t.*, o.order_no from tax_invoice t join orders o on o.id = t.order_id
      where t.status = 'REQUESTED' and t.requested_at < ${new Date(t.getTime() - ISSUE_DELAY_MS)}`) {
    const issuedAt = new Date(new Date(inv.requested_at).getTime() + ISSUE_DELAY_MS);
    const no = kstDate(issuedAt).replaceAll("-", "") + "-YP-" + String(inv.id).padStart(7, "0");
    await sql`update tax_invoice set status = 'ISSUED', invoice_no = ${no}, issued_at = ${issuedAt} where id = ${inv.id}`;
    await notify(inv.member_id, "ORDER", "세금계산서가 발행되었어요 (모의)", `${inv.order_no} · ${num(inv.amount)}원 · ${inv.email}로 보냈다고 가정해요`, "/my/biz", null);
    n++;
  }
  return n;
}
