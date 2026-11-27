/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { myReviews, reviewable } from "@/lib/my-reviews";
import { statusLabel } from "@/lib/order-status";
import { fmtDate } from "@/lib/kst";
import { MyNav } from "@/components/MyNav";
import { deleteReviewAction } from "@/app/actions/reviews";

export const metadata = { title: "리뷰 관리 - YangPang" };

/** 리뷰 관리 (기획서 MY-07) */
export default async function MyReviewsPage({ searchParams }: PageProps<"/my/reviews">) {
  const me = await requireMe();
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "writable";
  const [writable, written] = await Promise.all([reviewable(me.id), myReviews(me.id)]);
  const tabCls = (on: boolean) => `px-4 py-2 ${on ? "border-b-2 border-gray-900 font-bold" : "text-gray-500"}`;
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="reviews" />
        <section className="min-w-0 flex-1 text-sm">
          <h1 className="mb-4 text-xl font-bold">리뷰 관리</h1>
          <div className="mb-4 flex border-b border-gray-200">
            <Link href="/my/reviews?tab=writable" className={tabCls(tab === "writable")}>{"작성 가능한 리뷰 " + writable.length}</Link>
            <Link href="/my/reviews?tab=written" className={tabCls(tab === "written")}>{"작성한 리뷰 " + written.length}</Link>
          </div>

          {tab === "writable" && (
            <ul className="space-y-2">
              {writable.map((i) => (
                <li key={i.id} className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
                  <img src={i.image_url ?? ""} alt="" className="h-14 w-14 rounded object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1">{i.product_name}</p>
                    <p className="text-xs text-gray-500">{(i.option_text ?? "단일 상품") + " · " + statusLabel(i.status)}</p>
                  </div>
                  <Link href={`/my/reviews/new?orderItem=${i.id}`} className="btn-primary shrink-0 py-1.5">리뷰 쓰기</Link>
                </li>
              ))}
              {writable.length === 0 && <li className="rounded-lg bg-gray-50 p-10 text-center text-gray-500">작성할 리뷰가 없어요</li>}
            </ul>
          )}

          {tab === "written" && (
            <ul className="space-y-3">
              {written.map((r) => (
                <li key={r.id} className="rounded-lg border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="stars"><span style={{ width: `${r.rating * 20}%` }}></span></span>
                    <span className="text-xs text-gray-400">{fmtDate(r.created_at) + (r.status === "HIDDEN" ? " · 신고로 숨김" : "")}</span>
                  </div>
                  <Link href={`/products/${r.product_id}#reviews`} className="mt-1 block text-xs text-brand-700 hover:underline">
                    {"상품 #" + r.product_id + (r.option_text != null ? " · " + r.option_text : "")}
                  </Link>
                  {r.headline != null && <p className="mt-1 font-bold">{r.headline}</p>}
                  <p className="mt-1 line-clamp-3 whitespace-pre-line text-gray-700">{r.content}</p>
                  <p className="mt-2 text-xs text-gray-500">{"도움돼요 " + r.helpful_count + (r.photo_count > 0 ? " · 사진 " + r.photo_count + "장" : "")}</p>
                  <div className="mt-2 flex gap-3 text-xs">
                    <Link href={`/my/reviews/${r.id}/edit`} className="text-brand-700 hover:underline">수정</Link>
                    <form action={deleteReviewAction.bind(null, r.id)}><button className="text-gray-400 hover:text-sale">삭제</button></form>
                  </div>
                </li>
              ))}
              {written.length === 0 && <li className="rounded-lg bg-gray-50 p-10 text-center text-gray-500">작성한 리뷰가 없어요</li>}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
