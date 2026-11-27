import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { dashboardStats } from "@/lib/admin/orders";
import { num } from "@/lib/format";

export const metadata = { title: "대시보드 - YangPang 관리자" };

/** 관리자 대시보드 (Java admin/dashboard.html) */
export default async function AdminDashboard() {
  await requireAdmin();
  const s = await dashboardStats();
  return (
    <main>
      <h1 className="mb-6 text-xl font-bold">대시보드</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <div className="rounded-lg bg-white p-5">
          <p className="text-gray-500">오늘 주문</p>
          <p className="mt-1 text-3xl font-extrabold">{num(s.ordersToday)}</p>
        </div>
        <div className="rounded-lg bg-white p-5">
          <p className="text-gray-500">오늘 결제금액</p>
          <p className="mt-1 text-3xl font-extrabold">{num(s.salesToday)}원</p>
        </div>
        <Link href="/admin/orders?status=ONGOING" className="rounded-lg bg-white p-5 hover:ring-2 hover:ring-brand-500">
          <p className="text-gray-500">입금대기 / 출고대기</p>
          <p className="mt-1 text-3xl font-extrabold">
            <span>{s.pendingPayments}</span> / <span>{s.toShip}</span>
          </p>
        </Link>
        <div className="rounded-lg bg-white p-5">
          <p className="text-gray-500">회원</p>
          <p className="mt-1 text-3xl font-extrabold">{num(s.members)}</p>
        </div>
        <Link href="/admin/products" className="rounded-lg bg-white p-5 hover:ring-2 hover:ring-brand-500">
          <p className="text-gray-500">상품</p>
          <p className="mt-1 text-3xl font-extrabold">{num(s.products)}</p>
        </Link>
      </div>
      <p className="mt-6 text-xs text-gray-500">모든 수치는 가짜 데이터 기준입니다.</p>
    </main>
  );
}
