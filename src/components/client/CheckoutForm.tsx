"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * 주문서 폼: 쿠폰·캐시(.recalc)를 바꾸면 같은 주소에 폼 값을 붙여 다시 불러와 금액을 다시 계산한다 (Java htmx GET /checkout).
 * 제출은 서버 액션(주문 생성).
 */
export function CheckoutForm({ action, children, className }: { action: (f: FormData) => void; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);

  const recalc = () => {
    const f = ref.current;
    if (!f) return;
    const p = new URLSearchParams();
    new FormData(f).forEach((v, k) => {
      if (!k.startsWith("$") && k !== "agree" && k !== "expectedAmount" && typeof v === "string") p.append(k, v);
    });
    router.replace("/checkout?" + p.toString(), { scroll: false });
  };

  return (
    <form
      ref={ref}
      id="checkout-form"
      action={action}
      className={className}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t.classList.contains("recalc")) recalc();
      }}
      onClick={(e) => {
        const btn = (e.target as HTMLElement).closest("[data-fill-target]") as HTMLElement | null;
        if (!btn) return;
        const input = ref.current?.querySelector(btn.dataset.fillTarget!) as HTMLInputElement | null;
        if (input) {
          input.value = btn.dataset.fillValue ?? "0";
          recalc();
        }
      }}
    >
      {children}
    </form>
  );
}
