"use client";

import { useToast } from "./Toast";

/** 글자를 복사하고 토스트 */
export function CopyButton({ text, className, label = "링크 복사" }: { text: string; className?: string; label?: string }) {
  const toast = useToast();
  return (
    <button type="button" className={className}
      onClick={() => {
        navigator.clipboard?.writeText(text);
        toast("링크를 복사했어요");
      }}>
      {label}
    </button>
  );
}
