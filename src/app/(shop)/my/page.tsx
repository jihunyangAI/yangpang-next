/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { myOrderCount, myOrders } from "@/lib/my-orders";
import { reorders } from "@/lib/reco";
import { cardsByIds } from "@/lib/catalog";
import { now } from "@/lib/clock";
import { diffDays, kstDate } from "@/lib/kst";
import { num } from "@/lib/format";
import { MyNav, OrderCard } from "@/components/MyNav";
import { ReorderButton } from "@/components/client/ReorderButton";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "마이양팡 - YangPang" };

/** 마이양팡 홈 (기획서 MY-01) */
export default async function MyHomePage() {
  const me = await requireMe();
  const [ongoing, done, canceled, recent, re] = await Promise.all([
    myOrderCount(me.id, "ONGOING"),
    myOrderCount(me.id, "DONE"),
    myOrderCount(me.id, "CANCELED"),
    myOrders(me.id, "M3", "ALL", 0, 3).then((r) => r.orders),
    reorders(me.id, 6),
  ]);
  const cards = new Map((await cardsByIds(re.map((r) => r.productId))).map((c) => [c.productId, c]));
  const today = kstDate(await now());
  const reorderCards = re
    .filter((r) => cards.has(r.productId))
    .map((r) => {
      const over = diffDays(r.dueDate, today);
      const cycle = r.personal ? `평소 ${r.cycleDays}일마다 구매` : `보통 ${r.cycleDays}일 주기`;
      const when = over > 0 ? `예상 시점보다 ${over}일 지났어요` : over === 0 ? "오늘이 다시 살 때예요" : `${-over}일 뒤면 다시 살 때예요`;
      return { card: cards.get(r.productId)!, lastVendorItemId: r.lastVendorItemId, note: `${cycle} · ${when}`, overdue: over >= 0 };
    });

  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="home" />
        <section className="min-w-0 flex-1 space-y-6">
          <div className="card flex items-center gap-4 p-5 md:p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gray-900 text-xl font-extrabold text-white" aria-hidden="true">
              {me.name.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="text-xl font-extrabold tracking-tight">{me.name}님, 안녕하세요</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
                <span>{me.email}</span>
                {me.isPlus ? (
                  <span className="badge border border-gold text-gold">양팡플러스</span>
                ) : (
                  <span className="badge bg-gray-100 text-gray-600">일반 회원</span>
                )}
              </p>
            </div>
          </div>

          {reorderCards.length > 0 && (
            <div>
              <h2 className="mb-1 text-lg font-extrabold tracking-tight">다시 살 때가 됐어요</h2>
              <p className="mb-3 text-xs text-gray-500">같은 상품을 여러 번 샀으면 내 구매 간격으로, 아니면 분류별 소모 주기로 계산했어요</p>
              <ul className="space-y-2">
                {reorderCards.map((r) => (
                  <li key={r.card.productId} className="card flex items-center gap-3 p-3">
                    <Link href={`/products/${r.card.productId}`} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100 ring-1 ring-black/[0.04]">
                      <img src={r.card.imageUrl} alt="" className="h-full w-full object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/products/${r.card.productId}`} className="line-clamp-1 text-sm hover:underline">{r.card.name}</Link>
                      <p className={`text-xs ${r.overdue ? "text-brand-700" : "text-sea-700"}`}>{r.note}</p>
                      <p className="price text-sm">{num(r.card.salePrice)}원</p>
                    </div>
                    <ReorderButton vendorItemId={r.lastVendorItemId} soldOut={r.card.soldOut} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="mb-3 text-lg font-extrabold tracking-tight">최근 3개월 주문</h2>
            <div className="card grid grid-cols-3 divide-x divide-gray-100 overflow-hidden text-center">
              <Link href="/my/orders?status=ONGOING" className="py-5 transition-colors hover:bg-gray-50">
                <p className="text-2xl font-extrabold tabular-nums text-arrival">{ongoing}</p><p className="mt-1 text-xs text-gray-500">진행중</p>
              </Link>
              <Link href="/my/orders?status=DONE" className="py-5 transition-colors hover:bg-gray-50">
                <p className="text-2xl font-extrabold tabular-nums">{done}</p><p className="mt-1 text-xs text-gray-500">배송완료</p>
              </Link>
              <Link href="/my/orders?status=CANCELED" className="py-5 transition-colors hover:bg-gray-50">
                <p className="text-2xl font-extrabold tabular-nums text-gray-400">{canceled}</p><p className="mt-1 text-xs text-gray-500">취소·반품</p>
              </Link>
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold tracking-tight">최근 주문</h2>
              <Link href="/my/orders" className="text-sm font-medium text-gray-600 hover:text-gray-900">전체 보기 ›</Link>
            </div>
            <div className="space-y-3">
              {recent.map((o) => <OrderCard key={o.id} o={o} />)}
              {recent.length === 0 && <EmptyState action={{ href: "/", label: "쇼핑하러 가기" }}>최근 주문이 없어요</EmptyState>}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
