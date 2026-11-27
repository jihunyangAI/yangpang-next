"use client";

/** 누르면 전체 선택되는 읽기 전용 입력칸 (공유 링크 복사용) */
export function SelectOnClick({ value, label, className }: { value: string; label: string; className?: string }) {
  return <input readOnly className={className} value={value} aria-label={label} onClick={(e) => e.currentTarget.select()} />;
}
