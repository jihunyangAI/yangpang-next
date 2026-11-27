import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { benefitText, specOf, usableCoupons } from "@/lib/coupons";
import { num } from "@/lib/format";
import { fmtDate } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "쿠폰함 - YangPang" };

/** 쿠폰함 (Java CouponController.myCoupons) */
export default async function MyCouponsPage() {
  const me = await requireMe();
  await usableCoupons(me.id); // 기간 지난 쿠폰을 만료로 정리
  const all = await sql`select mc.id mc_id, mc.status mc_status, mc.expires_at, mc.used_at, c.* from member_coupon mc
    join coupon c on c.id = mc.coupon_id where mc.member_id = ${me.id} order by mc.issued_at desc`;
  const available = all.filter((m) => m.mc_status === "AVAILABLE");
  const ended = all.filter((m) => m.mc_status !== "AVAILABLE");
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="coupons" />
        <section className="min-w-0 flex-1 text-sm">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-2xl font-extrabold tracking-tight">쿠폰함 <span className="text-base font-normal text-gray-500">{available.length + "장"}</span></h1>
            <Link href="/coupons" className="text-brand-700 hover:underline">쿠폰존 가기 ›</Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {available.map((m) => (
              <li key={m.mc_id} className="card p-4">
                <p className="text-lg font-extrabold text-brand-700">{benefitText(specOf(m))}</p>
                <p className="font-bold">{m.name}</p>
                <p className="text-xs text-gray-500">
                  {(m.coupon_type === "CART" ? "장바구니 쿠폰" : "상품 쿠폰") + (m.min_order_amount > 0 ? ` · ${num(m.min_order_amount)}원 이상` : "") + " · " + fmtDate(m.expires_at) + "까지"}
                </p>
              </li>
            ))}
          </ul>
          {available.length === 0 && <EmptyState icon="ticket" action={{ href: "/coupons", label: "쿠폰존 가기" }}>쓸 수 있는 쿠폰이 없어요</EmptyState>}

          {ended.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer text-gray-500">{"사용·만료된 쿠폰 " + ended.length + "장"}</summary>
              <ul className="mt-2 space-y-1 text-xs text-gray-500">
                {ended.map((m) => (
                  <li key={m.mc_id}>{m.name + " · " + (m.mc_status === "USED" ? fmtDate(m.used_at) + " 사용" : "기간 만료")}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </main>
  );
}
