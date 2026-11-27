"use client";

import { useAddToCart } from "./ProductClient";

/** 목록 화면의 "장바구니 담기" 버튼 (오늘의 특가·리퍼마켓) */
export function CartAddButton({ vendorItemId, className, label = "장바구니 담기" }: { vendorItemId: number; className?: string; label?: string }) {
  const { add, pending } = useAddToCart();
  return (
    <button type="button" className={className} disabled={pending} onClick={() => add(vendorItemId, 1)}>
      {label}
    </button>
  );
}
