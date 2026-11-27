import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { lastBusinessInfo, myTaxInvoices, TAX_STATUS_LABEL } from "@/lib/biz";
import { num } from "@/lib/format";
import { fmtDate } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";

export const metadata = { title: "비즈 · 세금계산서 - YangPang" };

/** 비즈 회원: 세금계산서 요청 내역 */
export default async function BizPage() {
  const me = await requireMe();
  if (!me.isBiz) redirect("/my");
  const [invoices, bizInfo] = await Promise.all([myTaxInvoices(me.id), lastBusinessInfo(me.id)]);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="biz" />
        <section className="min-w-0 flex-1 space-y-4 text-sm">
          <div>
            <h1 className="text-xl font-bold">비즈 · 세금계산서</h1>
            <p className="mt-1 text-xs text-gray-500">
              사업자 회원가가 있는 상품은 장바구니·주문서에 자동으로 적용돼요. 결제한 주문의 상세 화면에서 세금계산서를 요청하면 1시간 안에 발행돼요 (모의 발행, 국세청 전송 없음).
            </p>
          </div>

          {bizInfo && (
            <div className="rounded-lg border border-gray-200 p-4 text-xs">
              <p className="mb-1 font-bold">최근 사업자 정보</p>
              <p>{bizInfo.companyName + " · 대표 " + bizInfo.ceoName + " · " + bizInfo.businessNo + " · " + bizInfo.email}</p>
            </div>
          )}

          {invoices.length === 0 ? (
            <div className="rounded-lg border border-gray-200 px-4 py-12 text-center text-gray-500">
              아직 요청한 세금계산서가 없어요. <Link href="/my/orders" className="text-brand-700 underline">주문목록</Link>에서 주문을 골라 요청해 보세요.
            </div>
          ) : (
            <table className="w-full overflow-hidden rounded-lg border border-gray-200 bg-white text-left text-xs">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-3 py-2">요청일</th><th className="px-3 py-2">주문</th><th className="px-3 py-2">상호</th>
                  <th className="px-3 py-2 text-right">합계</th><th className="px-3 py-2">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoices.map((t) => (
                  <tr key={t.id}>
                    <td className="px-3 py-2">{fmtDate(t.requested_at)}</td>
                    <td className="px-3 py-2"><Link href={`/my/orders/${t.order_no}`} className="font-mono hover:underline">{t.order_no}</Link></td>
                    <td className="px-3 py-2">{t.company_name}</td>
                    <td className="px-3 py-2 text-right">{num(t.amount) + "원"}</td>
                    <td className="px-3 py-2">
                      <b>{TAX_STATUS_LABEL[t.status] ?? t.status}</b>
                      {t.invoice_no != null && <span className="block font-mono text-gray-400">{t.invoice_no}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
