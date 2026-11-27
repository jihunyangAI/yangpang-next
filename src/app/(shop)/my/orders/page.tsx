import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { myOrders, PERIODS, STATUS_FILTERS } from "@/lib/my-orders";
import { MyNav, OrderCard } from "@/components/MyNav";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "주문목록 - YangPang" };

/** 주문목록 (기획서 MY-01) */
export default async function MyOrdersPage({ searchParams }: PageProps<"/my/orders">) {
  const me = await requireMe();
  const sp = await searchParams;
  const period = PERIODS.some(([k]) => k === sp.period) ? (sp.period as string) : "M6";
  const status = STATUS_FILTERS.some(([k]) => k === sp.status) ? (sp.status as string) : "ALL";
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await myOrders(me.id, period, status, page - 1, 10);
  const url = (p: Record<string, string | number>) => "/my/orders?" + new URLSearchParams({ period, status, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) });
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="orders" />
        <section className="min-w-0 flex-1">
          <h1 className="mb-4 text-2xl font-extrabold tracking-tight">주문목록</h1>
          <div className="mb-4 space-y-2 text-sm">
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {STATUS_FILTERS.map(([k, label]) => (
                <Link key={k} href={url({ status: k })} className={`shrink-0 rounded-full border px-3 py-1 ${k === status ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 text-gray-600"}`}>
                  {label}
                </Link>
              ))}
            </div>
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {PERIODS.map(([k, label]) => (
                <Link key={k} href={url({ period: k })} className={`shrink-0 rounded-md border px-3 py-1 text-xs ${k === period ? "border-brand-600 font-bold text-brand-700" : "border-gray-200 text-gray-500"}`}>
                  {label}
                </Link>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {r.orders.map((o) => <OrderCard key={o.id} o={o} />)}
            {r.orders.length === 0 && <EmptyState action={{ href: "/", label: "쇼핑하러 가기" }}>조건에 맞는 주문이 없어요</EmptyState>}
          </div>
          {r.totalPages > 1 && (
            <nav className="mt-6 flex justify-center gap-1 text-sm">
              {Array.from({ length: r.totalPages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={url({ page: n })} className={`min-w-8 rounded-md px-2.5 py-1.5 text-center ${n === page ? "bg-brand-600 font-bold text-white" : "text-gray-600 hover:bg-gray-100"}`}>
                  {n}
                </Link>
              ))}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
