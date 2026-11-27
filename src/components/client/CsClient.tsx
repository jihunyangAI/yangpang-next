"use client";

import { useRef } from "react";
import { faqViewedAction } from "@/app/actions/cs";

/** FAQ 한 개 (처음 펼칠 때 본 수 +1) */
export function FaqItem({ id, question, answer, categoryLabel }: { id: number; question: string; answer: string; categoryLabel: string }) {
  const sent = useRef(false);
  return (
    <details className="group px-4 py-3 text-sm">
      <summary
        className="flex cursor-pointer list-none items-start gap-2 font-medium [&::-webkit-details-marker]:hidden"
        onClick={() => {
          if (sent.current) return;
          sent.current = true;
          faqViewedAction(id).catch(() => {});
        }}
      >
        <b className="text-brand-600">Q</b>
        <span className="flex-1">{question}</span>
        <span className="shrink-0 text-xs text-gray-400">{categoryLabel}</span>
      </summary>
      <p className="mt-2 flex gap-2 rounded-xl bg-gray-50 p-3 leading-relaxed text-gray-700">
        <b className="text-sea-600">A</b>
        <span>{answer}</span>
      </p>
    </details>
  );
}

/** 고객센터 "AI 쇼핑 도우미" 바로가기 → 화면 구석의 채팅 창을 연다 */
export function OpenChatButton() {
  return (
    <button
      type="button"
      onClick={() => {
        const d = document.getElementById("chat-widget") as HTMLDetailsElement | null;
        if (d) d.open = true;
      }}
      className="rounded-2xl bg-violet-50 p-4 text-left hover:ring-2 hover:ring-violet-200"
    >
      <p className="text-xl">✨</p>
      <p className="mt-1 font-bold text-violet-900">AI 쇼핑 도우미</p>
      <p className="text-xs text-violet-700">바로 답해요 · 틀릴 수 있어요</p>
    </button>
  );
}
