"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useAction } from "./useAction";
import { createPartnersLink } from "@/app/actions/partners";

/** 상품 상세의 "파트너스 링크" 버튼과 결과 상자 (결과는 구매 폼 바로 아래 자리에) */
export function PartnersLinkButton({ productId }: { productId: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const { exec, back } = useAction();
  const slot = typeof document === "undefined" ? null : document.getElementById("partners-link");
  return (
    <>
      <button type="button" className="underline-offset-4 hover:text-gray-900 hover:underline"
        onClick={() => exec(() => createPartnersLink(productId, back()), (d) => setUrl(d.url))}>
        파트너스 링크
      </button>
      {url &&
        slot &&
        createPortal(
          <div className="mt-3 rounded-2xl bg-sea-50 p-3 text-sm">
            <p className="font-bold text-sea-700">파트너스 링크가 준비됐어요</p>
            <input readOnly className="input mt-2 h-9 w-full font-mono text-xs" value={url} onClick={(e) => e.currentTarget.select()} aria-label="파트너스 링크" />
            <p className="mt-1 text-xs text-gray-500">
              이 링크로 들어온 분이 24시간 안에 주문하면 3%가 실적으로 쌓여요 (모의) · <a href="/partners" className="underline">실적 보기</a>
            </p>
          </div>,
          slot,
        )}
    </>
  );
}
