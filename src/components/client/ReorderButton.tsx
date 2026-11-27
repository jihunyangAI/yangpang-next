"use client";

import { useAddToCart } from "./ProductClient";

/** 마이양팡 홈 "다시 담기" */
export function ReorderButton({ vendorItemId, soldOut }: { vendorItemId: number; soldOut: boolean }) {
  const { add, pending } = useAddToCart();
  return (
    <button type="button" className="btn-outline shrink-0 py-1.5" disabled={soldOut || pending} onClick={() => add(vendorItemId, 1)}>
      {soldOut ? "품절" : "다시 담기"}
    </button>
  );
}
