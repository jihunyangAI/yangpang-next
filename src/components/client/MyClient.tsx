"use client";

import { moveWishAction } from "@/app/actions/history";
import { useAction } from "./useAction";

/** 찜 상품 폴더 옮기기 상자 */
export function FolderSelect({ productId, folders, current }: { productId: number; folders: { id: number; name: string }[]; current: number | null }) {
  const { exec, pending } = useAction();
  return (
    <select
      name="folderId"
      className="input mt-1 h-8 py-0 text-xs"
      defaultValue={current ?? 0}
      disabled={pending}
      onChange={(e) => exec(() => moveWishAction(productId, Number(e.target.value)))}
    >
      <option value={0}>폴더 없음</option>
      {folders.map((f) => (
        <option key={f.id} value={f.id}>{f.name}</option>
      ))}
    </select>
  );
}

/** 고르면 그 값으로 화면을 다시 여는 선택 상자 (template의 {v} 자리에 값) */
export function NavSelect({ name, className, value, template, options }: { name: string; className?: string; value: number | string; template: string; options: [number | string, string][] }) {
  return (
    <select name={name} className={className} defaultValue={value} onChange={(e) => (window.location.href = template.replace("{v}", encodeURIComponent(e.target.value)))}>
      {options.map(([v, label]) => (
        <option key={v} value={v}>{label}</option>
      ))}
    </select>
  );
}

