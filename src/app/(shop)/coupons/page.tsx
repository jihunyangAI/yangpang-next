import { downloadableCoupons } from "@/app/actions/shop";
import { CouponCard } from "@/components/client/ProductClient";

export const metadata = { title: "쿠폰존 - YangPang" };

/** 쿠폰존 (기획서 5.12) */
export default async function CouponZonePage() {
  const coupons = await downloadableCoupons(null);
  return (
    <main className="flex-1">
      <div className="container-page py-6 md:py-10">
        <h1 className="text-2xl font-extrabold tracking-tight">쿠폰존</h1>
        <p className="mt-1 text-sm text-gray-500">받은 쿠폰은 주문서에서 가장 유리하게 자동 적용돼요. (연구용 데모: 모든 할인은 모의 결제에만 반영)</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c) => <CouponCard key={c.id} c={c} />)}
        </div>
        {coupons.length === 0 && <p className="mt-6 card p-10 text-center text-gray-500">지금 받을 수 있는 쿠폰이 없어요</p>}
      </div>
    </main>
  );
}
