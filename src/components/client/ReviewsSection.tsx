"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { useAction } from "./useAction";
import { helpfulAction, loadReviews, reportAction } from "@/app/actions/shop";
import { num } from "@/lib/format";
import { fmtDate } from "@/lib/kst";

type Data = Awaited<ReturnType<typeof loadReviews>>;
type Item = Data["list"]["items"][number];
const SORTS = [
  ["BEST", "베스트순"],
  ["LATEST", "최신순"],
  ["HIGH", "평점 높은순"],
  ["LOW", "평점 낮은순"],
] as const;

function Helpful({ r }: { r: Item }) {
  const [count, setCount] = useState(r.helpfulCount);
  const [voted, setVoted] = useState(false);
  const { exec, back } = useAction();
  return (
    <button type="button" onClick={() => exec(() => helpfulAction(r.id, back()), (d) => (setCount(d.count), setVoted(true)))}
      className={`rounded-full border px-3 py-1 ${voted ? "border-brand-600 text-brand-700" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}>
      👍 도움이 돼요 {count}
    </button>
  );
}

function ReviewItem({ r }: { r: Item }) {
  const { exec, back } = useAction();
  return (
    <article className="py-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
        <span className="stars"><span style={{ width: `${r.rating * 20}%` }}></span></span>
        <b className="text-gray-800">{r.reviewer}</b>
        <span>{fmtDate(r.createdAt)}</span>
        {r.verified && <span className="badge bg-brand-50 text-brand-700">구매 인증</span>}
        {r.mine && <span className="badge bg-gray-100 text-gray-600">내 리뷰</span>}
      </div>
      {r.optionText && <p className="mt-1 text-xs text-gray-400">{r.optionText}</p>}
      {r.sponsored && <p className="mt-2 rounded bg-yellow-50 px-2 py-1 text-xs text-yellow-800">양팡체험단 이벤트로 상품을 무료로 제공받아 작성된 후기입니다.</p>}
      {r.headline && <p className="mt-2 font-bold">{r.headline}</p>}
      {Object.keys(r.survey).length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
          {Object.entries(r.survey).map(([k, v]) => (
            <span key={k} className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-600">{k} · {v}</span>
          ))}
        </div>
      )}
      <p className="mt-2 whitespace-pre-line leading-relaxed text-gray-700">{r.content}</p>
      {r.photos.length > 0 && (
        <div className="mt-2 flex gap-2">
          {r.photos.map((ph) => <img key={ph} src={ph} alt="리뷰 사진" loading="lazy" className="h-20 w-20 rounded object-cover" />)}
        </div>
      )}
      {r.sellerReply && (
        <div className="mt-3 rounded bg-gray-50 p-3 text-xs text-gray-600">
          <b className="text-gray-800">판매자 답글</b>
          <p className="mt-1 whitespace-pre-line">{r.sellerReply}</p>
        </div>
      )}
      <div className="mt-3 flex items-center gap-3 text-xs">
        <Helpful r={r} />
        {!r.mine && (
          <button type="button" className="text-gray-400 hover:text-gray-700" onClick={() => exec(() => reportAction(r.id, back()))}>신고</button>
        )}
      </div>
    </article>
  );
}

/** 상품 상세의 리뷰 영역 (화면이 열린 뒤 불러옴, 필터·더보기·도움돼요·신고) */
export function ReviewsSection({ productId }: { productId: number }) {
  const [filter, setFilter] = useState({ sort: "BEST" as (typeof SORTS)[number][0], rating: 0, photo: false, q: "" });
  const [data, setData] = useState<Data | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  useEffect(() => {
    loadReviews(productId, filter.sort, filter.rating, filter.photo, filter.q, 1).then((d) => {
      setData(d);
      setItems(d.list.items);
      setPage(1);
      setHasNext(d.list.hasNext);
    });
  }, [productId, filter]);

  if (!data) return <p className="py-8 text-center text-sm text-gray-400">상품평을 불러오는 중...</p>;
  const s = data.summary!;
  return (
    <section id="reviews-section" className="text-sm">
      {s.total > 0 ? (
        <div className="grid gap-6 rounded-lg bg-gray-50 p-5 md:grid-cols-[200px_1fr_1fr]">
          <div className="text-center">
            <p className="text-4xl font-extrabold">{s.average}</p>
            <span className="stars text-lg"><span style={{ width: `${s.averageNum * 20}%` }}></span></span>
            <p className="mt-1 text-gray-500">{num(s.total)}개 상품평</p>
          </div>
          <div className="space-y-1">
            {s.bars.map((b) => (
              <div key={b.stars} className="flex items-center gap-2 text-xs">
                <span className="w-8 text-gray-500">{b.stars}점</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200"><span className="block h-full bg-star" style={{ width: `${b.percent}%` }}></span></span>
                <span className="w-9 text-right text-gray-500">{b.percent}%</span>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {s.surveys.map((sv) => (
              <div key={sv.question}>
                <p className="text-xs font-semibold text-gray-700">{sv.question}</p>
                <p className="text-xs text-gray-500">
                  {sv.choices.map((c, i) => (
                    <span key={c.label} className={c.top ? "font-bold text-gray-900" : ""}>
                      {c.label} {c.percent}%{i < sv.choices.length - 1 ? " · " : ""}
                    </span>
                  ))}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-lg bg-gray-50 p-8 text-center text-gray-500">아직 상품평이 없어요. 구매 후 첫 리뷰를 남겨 주세요.</div>
      )}

      {s.photos.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 font-semibold">사진 리뷰</p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {s.photos.map((ph) => <img key={ph.reviewId} src={ph.url} alt="리뷰 사진" className="h-20 w-20 shrink-0 rounded object-cover" />)}
          </div>
        </div>
      )}

      {s.total > 0 && (
        <form className="mt-5 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "");
            setFilter({ ...filter, q });
          }}>
          <select name="sort" value={filter.sort} onChange={(e) => setFilter({ ...filter, sort: e.target.value as typeof filter.sort })} className="rounded border border-gray-300 px-2 py-1.5">
            {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select name="rating" value={filter.rating} onChange={(e) => setFilter({ ...filter, rating: Number(e.target.value) })} className="rounded border border-gray-300 px-2 py-1.5">
            <option value={0}>모든 별점</option>
            {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r}점</option>)}
          </select>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={filter.photo} onChange={(e) => setFilter({ ...filter, photo: e.target.checked })} className="accent-brand-600" /> 사진 리뷰만
          </label>
          <input type="search" name="q" defaultValue={filter.q} placeholder="리뷰 키워드 검색" className="w-40 rounded border border-gray-300 px-2 py-1.5" />
          <span className="text-xs text-gray-500">{num(data.list.total)}개</span>
        </form>
      )}

      <div className="mt-3 divide-y divide-gray-100">
        {items.map((r) => <ReviewItem key={r.id} r={r} />)}
        {hasNext && (
          <div className="py-4 text-center">
            <button type="button" className="btn-outline"
              onClick={() =>
                loadReviews(productId, filter.sort, filter.rating, filter.photo, filter.q, page + 1).then((d) => {
                  setItems([...items, ...d.list.items]);
                  setPage(page + 1);
                  setHasNext(d.list.hasNext);
                })
              }>
              리뷰 더보기
            </button>
          </div>
        )}
      </div>
      {s.total > 0 && items.length === 0 && <p className="py-8 text-center text-gray-500">조건에 맞는 리뷰가 없어요</p>}
    </section>
  );
}
