import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { cashBalance, cashExpiringSoon, CASH_TYPES, type CashType } from "@/lib/cash";
import { num } from "@/lib/format";
import { fmtDateTime } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "양팡캐시 - YangPang" };

/** 양팡캐시 (Java CouponController.myCash) */
export default async function MyCashPage() {
  const me = await requireMe();
  const [balance, expiringSoon, entries] = await Promise.all([
    cashBalance(me.id),
    cashExpiringSoon(me.id),
    sql`select * from cash_ledger where member_id = ${me.id} order by created_at desc, id desc limit 100`,
  ]);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="cash" />
        <section className="min-w-0 max-w-2xl flex-1 text-sm">
          <h1 className="mb-4 text-2xl font-extrabold tracking-tight">양팡캐시</h1>
          <div className="rounded-lg bg-brand-50 p-5">
            <p className="text-gray-600">사용 가능한 캐시</p>
            <p className="price mt-1 text-3xl text-brand-700">{num(balance) + "원"}</p>
            {expiringSoon > 0 && (
              <p className="mt-1 text-sm font-semibold text-sale">{`30일 안에 소멸 예정 ${num(expiringSoon)}원 · 먼저 적립된 캐시부터 쓰여요`}</p>
            )}
            <p className="mt-2 text-xs text-gray-500">유효기간: 적립 후 1년 · 적립: 양페이 결제 상품 구매확정 시 1% · 리뷰 50원(사진 리뷰 100원) · 배송 지연 보상 1,000원</p>
          </div>
          <ul className="mt-4 divide-y divide-gray-100">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between py-3">
                <div>
                  <p>{e.description}</p>
                  <p className="text-xs text-gray-400">{(CASH_TYPES[e.entry_type as CashType] ?? e.entry_type) + " · " + fmtDateTime(e.created_at)}</p>
                </div>
                <b className={e.amount > 0 ? "text-arrival" : "text-gray-700"}>{(e.amount > 0 ? "+" : "") + num(e.amount) + "원"}</b>
              </li>
            ))}
          </ul>
          {entries.length === 0 && <EmptyState icon="coin" action={{ href: "/attendance", label: "출석체크로 캐시 받기" }}>캐시 내역이 없어요</EmptyState>}
        </section>
      </div>
    </main>
  );
}
