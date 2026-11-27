import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { partnerLinks, partnerSummary } from "@/lib/partners";
import { baseUrl } from "@/lib/base-url";
import { num } from "@/lib/format";
import { MyNav } from "@/components/MyNav";
import { SelectOnClick } from "@/components/client/SelectOnClick";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "양팡 파트너스 - YangPang" };

/** 양팡 파트너스 (모의): 내 링크와 실적 */
export default async function PartnersPage() {
  const me = await requireMe();
  const [base, s, links] = await Promise.all([baseUrl(), partnerSummary(me.id), partnerLinks(me.id)]);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="partners" />
        <section className="min-w-0 flex-1 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight md:text-[28px]">양팡 파트너스</h1>
            <p className="mt-1 text-sm text-gray-600">
              상품 상세에서 공유 링크를 만들어 보세요. 링크로 들어온 분이 24시간 안에 주문하면 주문 금액의 <b>3%</b>가 실적으로 쌓이고, 구매확정되면 확정돼요.
            </p>
            <p className="mt-1 text-xs text-gray-500">연구용 모의 기능이라 실제로 지급되지 않아요. 내 링크로 내가 산 주문은 실적에 넣지 않아요.</p>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="card p-4"><p className="text-xs text-gray-500">링크 클릭</p><p className="price mt-1 text-2xl">{num(s.clicks)}</p></div>
            <div className="card p-4"><p className="text-xs text-gray-500">실적 주문</p><p className="price mt-1 text-2xl">{num(s.orders)}</p></div>
            <div className="card p-4"><p className="text-xs text-gray-500">확정 예정</p><p className="price mt-1 text-2xl text-sea-700">{num(s.pending)}원</p></div>
            <div className="card p-4">
              <p className="text-xs text-gray-500">이번 달 확정</p>
              <p className="price mt-1 text-2xl text-brand-700">{num(s.confirmedThisMonth)}원</p>
              <p className="text-xs text-gray-400">누적 {num(s.confirmedTotal)}원</p>
            </div>
          </div>

          <div>
            <h2 className="mb-2 font-extrabold tracking-tight">내 링크</h2>
            {links.length === 0 && (
              <EmptyState icon="link">아직 만든 링크가 없어요. 상품 상세의 &quot;파트너스 링크&quot;를 눌러 보세요</EmptyState>
            )}
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.id} className="card flex flex-col gap-2 p-4 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${l.productId}`} className="line-clamp-1 text-sm font-medium hover:underline">{l.productName}</Link>
                    <SelectOnClick value={`${base}/p/${l.code}`} label="공유 링크" className="input mt-1 h-9 w-full font-mono text-xs" />
                  </div>
                  <dl className="grid shrink-0 grid-cols-4 gap-3 text-center text-xs md:w-80">
                    <div><dt className="text-gray-500">클릭</dt><dd className="font-bold">{l.clicks}</dd></div>
                    <div><dt className="text-gray-500">주문</dt><dd className="font-bold">{l.orders}</dd></div>
                    <div><dt className="text-gray-500">예정</dt><dd className="price text-sea-700">{num(l.pending)}</dd></div>
                    <div><dt className="text-gray-500">확정</dt><dd className="price text-brand-700">{num(l.confirmed)}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
