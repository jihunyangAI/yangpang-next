"use client";

import { useState, type ReactNode } from "react";

/** 공통 탭 (서버가 그린 패널을 받아 보이기만 바꾼다). tone="dark"는 상록 바탕용 */
export function Tabs({ labels, panels, tone = "light", initial = 0 }: { labels: string[]; panels: ReactNode[]; tone?: "light" | "dark"; initial?: number }) {
  const [on, setOn] = useState(initial);
  const dark = tone === "dark";
  return (
    <div>
      <div role="tablist" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {labels.map((l, i) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={on === i}
            onClick={() => setOn(i)}
            className={`h-10 shrink-0 rounded-full px-5 text-sm font-bold transition-colors ${
              on === i
                ? dark ? "bg-white text-evergreen-900" : "bg-gray-900 text-white"
                : dark ? "bg-white/10 text-white/80 hover:bg-white/20" : "bg-white text-gray-700 ring-1 ring-gray-200 hover:ring-gray-300"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" hidden={on !== i}>
          {p}
        </div>
      ))}
    </div>
  );
}
