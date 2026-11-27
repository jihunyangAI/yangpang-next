import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { myClaims } from "@/lib/my-claims";
import { CLAIM_STATUS_LABEL, CLAIM_TYPE_LABEL } from "@/lib/claims";
import { num } from "@/lib/format";
import { fmtDate } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "취소·반품·교환 내역 - YangPang" };

/** 취소·반품·교환 내역 */
export default async function MyClaimsPage({ searchParams }: PageProps<"/my/claims">) {
  const me = await requireMe();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await myClaims(me.id, page - 1, 10);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="claims" />
        <section className="min-w-0 flex-1 text-sm">
          <h1 className="mb-4 text-2xl font-extrabold tracking-tight">취소·반품·교환 내역</h1>
          <ul className="space-y-3">
            {r.claims.map((c) => (
              <li key={c.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <p><b>{CLAIM_TYPE_LABEL[c.claim_type]}</b> <span className="text-gray-400">{fmtDate(c.requested_at)}</span></p>
                  <Link href={`/my/claims/${c.claim_no}`} className="text-brand-700 hover:underline">상세 ›</Link>
                </div>
                <p className={`mt-1 font-semibold ${c.status === "COMPLETED" ? "text-gray-900" : "text-arrival"}`}>{CLAIM_STATUS_LABEL[c.status]}</p>
                {c.items.length > 0 && (
                  <p className="mt-1 line-clamp-1 text-gray-600">{c.items[0].product_name + (c.items.length > 1 ? ` 외 ${c.items.length - 1}건` : "")}</p>
                )}
                {c.claim_type !== "EXCHANGE" && (
                  <p className="text-xs text-gray-500">{"환불 " + num(c.refund_amount) + "원" + (c.status === "COMPLETED" ? " (완료)" : " (예정)")}</p>
                )}
              </li>
            ))}
          </ul>
          {r.claims.length === 0 && <EmptyState action={{ href: "/my/orders", label: "주문목록 보기" }}>취소·반품·교환 내역이 없어요</EmptyState>}
        </section>
      </div>
    </main>
  );
}
