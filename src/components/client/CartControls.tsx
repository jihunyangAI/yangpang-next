"use client";

import { useAction } from "./useAction";
import { cartDelete, cartDeleteSelected, cartDeleteUnavailable, cartQuantity, cartSelect, cartSelectAll } from "@/app/actions/cart";

type R = Awaited<ReturnType<typeof cartDelete>>;

function useCart() {
  const { exec, pending, router } = useAction();
  return { pending, go: (fn: () => Promise<R>) => exec(fn, () => router.refresh()) };
}

export function SelectAll({ checked, count }: { checked: boolean; count: number }) {
  const { go, pending } = useCart();
  return (
    <label className="flex items-center gap-2 font-bold">
      <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={checked} disabled={pending} onChange={(e) => go(() => cartSelectAll(e.target.checked))} />
      전체선택 (<span>{count}</span>)
    </label>
  );
}

export function DeleteSelected() {
  const { go } = useCart();
  return (
    <button type="button" className="rounded-full bg-white px-3.5 py-1.5 text-xs text-gray-700 ring-1 ring-gray-200 hover:ring-gray-300"
      onClick={() => confirm("선택한 상품을 삭제할까요?") && go(() => cartDeleteSelected())}>
      선택삭제
    </button>
  );
}

export function LineCheck({ id, checked }: { id: number; checked: boolean }) {
  const { go, pending } = useCart();
  return (
    <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-brand-600" aria-label="선택" checked={checked} disabled={pending}
      onChange={(e) => go(() => cartSelect(id, e.target.checked))} />
  );
}

export function LineQty({ id, quantity, max }: { id: number; quantity: number; max: number }) {
  const { go, pending } = useCart();
  return (
    <div className="flex h-9 items-center rounded-full border border-gray-200 bg-white text-sm">
      <button type="button" className="h-full w-8 text-gray-600 disabled:text-gray-300" disabled={pending || quantity <= 1} aria-label="수량 줄이기"
        onClick={() => go(() => cartQuantity(id, quantity - 1))}>−</button>
      <span className="w-7 text-center font-bold leading-9">{quantity}</span>
      <button type="button" className="h-full w-8 text-gray-600 disabled:text-gray-300" disabled={pending || quantity >= max} aria-label="수량 늘리기"
        onClick={() => go(() => cartQuantity(id, quantity + 1))}>+</button>
    </div>
  );
}

export function LineDelete({ id }: { id: number }) {
  const { go } = useCart();
  return (
    <button type="button" className="self-start text-lg text-gray-400 hover:text-gray-700" aria-label="삭제" onClick={() => go(() => cartDelete(id))}>
      ×
    </button>
  );
}

export function DeleteUnavailable() {
  const { go } = useCart();
  return (
    <button type="button" className="text-sm text-gray-500 hover:text-gray-900" onClick={() => go(() => cartDeleteUnavailable())}>
      모두 삭제
    </button>
  );
}
