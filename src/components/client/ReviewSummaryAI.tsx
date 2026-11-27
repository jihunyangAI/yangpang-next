"use client";

import { useEffect, useState } from "react";
import { loadAiReviewSummary } from "@/app/actions/ai";

type Data = Awaited<ReturnType<typeof loadAiReviewSummary>>;

/** AI 리뷰 요약 (상품 상세가 열린 뒤 불러온다) */
export function ReviewSummaryAI({ productId }: { productId: number }) {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    loadAiReviewSummary(productId).then(setD);
  }, [productId]);
  if (!d) return <p className="mb-4 rounded-2xl bg-violet-50/60 p-4 text-sm text-violet-700">✨ AI가 리뷰를 요약하는 중...</p>;
  const s = d.s;
  return (
    <div id="ai-review-summary" className="mb-4">
      {s && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-violet-900">
            ✨ AI 리뷰 요약 <span className="text-xs font-normal text-violet-700/70">리뷰 {s.reviewCount}개 기준 · Claude가 요약 · 틀릴 수 있어요</span>
          </p>
          <p className="mt-2 text-gray-800">{s.summary}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {s.pros.length > 0 && <ul className="space-y-0.5 text-xs text-gray-700">{s.pros.map((x) => <li key={x}>👍 {x}</li>)}</ul>}
            {s.cons.length > 0 && <ul className="space-y-0.5 text-xs text-gray-700">{s.cons.map((x) => <li key={x}>🤔 {x}</li>)}</ul>}
          </div>
        </div>
      )}
      {!s && d.error && <p className="rounded-2xl bg-gray-50 p-3 text-xs text-gray-500">AI 리뷰 요약: {d.error}</p>}
    </div>
  );
}
