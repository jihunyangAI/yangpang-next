"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { categoryAttributesAction, createProductAction } from "@/app/actions/seller";
import type { Attribute } from "@/lib/seller/catalog";
import { useToast } from "./Toast";

/**
 * 셀러센터 새 상품 등록 폼 (Java seller/product-new.html + attributes.html).
 * 오류가 나도 입력값이 남도록 서버 액션 결과로 토스트만 띄우고, 성공하면 서버가 판매 상품 목록으로 보낸다.
 * 카테고리를 고르면 그 카테고리의 속성 입력칸을 바꿔 끼운다.
 */
export function SellerProductForm({ leaves }: { leaves: { id: number; path: string }[] }) {
  const toast = useToast();
  const [state, action, pending] = useActionState(createProductAction, { error: null, n: 0 });
  const [attributes, setAttributes] = useState<Attribute[] | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    if (state.error) toast(state.error);
  }, [state, toast]);

  // form action={...}은 끝나면 입력칸을 비우므로, 직접 보내서 오류 때 입력값이 남게 한다
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(() => action(fd));
  }

  function onCategory(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value === "" ? null : Number(e.target.value);
    start(async () => setAttributes(await categoryAttributesAction(id)));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-lg bg-white p-6">
      <label className="block">
        <span className="mb-1 block font-semibold">카테고리 (소분류)</span>
        <select name="categoryId" className="input" onChange={onCategory} defaultValue="">
          <option value="">선택하세요</option>
          {leaves.map((l) => (
            <option key={l.id} value={l.id}>
              {l.path}
            </option>
          ))}
        </select>
      </label>

      {/* 카테고리 속성 입력칸 */}
      <fieldset id="attributes" className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 font-semibold">카테고리 속성</legend>
        {(attributes == null || attributes.length === 0) && <p className="text-xs text-gray-400">카테고리를 고르면 입력해야 할 속성이 나타나요</p>}
        {attributes != null && (
          <div className="grid gap-3 sm:grid-cols-2">
            {attributes.map((a) => (
              <label key={a.name} className="block">
                <span className="mb-1 block font-medium">
                  <span>{a.name}</span>
                  {a.required ? <b className="text-sale">*</b> : <span className="text-xs font-normal text-gray-400">(선택)</span>}
                </span>
                {a.options.length > 0 ? (
                  <select name={`attr[${a.name}]`} className="input" defaultValue="">
                    <option value="">선택</option>
                    {a.options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input name={`attr[${a.name}]`} maxLength={100} className="input" />
                )}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block font-semibold">
            브랜드 <span className="font-normal text-gray-400">(선택)</span>
          </span>
          <input name="brandName" className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">상품명</span>
          <input name="name" maxLength={200} className="input" />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block font-semibold">상품 설명</span>
        <textarea name="description" rows={3} className="input" />
      </label>
      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 font-semibold">
          옵션 <span className="font-normal text-gray-400">(비우면 단일 상품)</span>
        </legend>
        <div className="grid grid-cols-[120px_1fr] gap-2">
          <input name="option1Name" className="input" placeholder="색상" />
          <input name="option1Values" className="input" placeholder="블랙, 화이트 (쉼표로 구분)" />
          <input name="option2Name" className="input" placeholder="사이즈" />
          <input name="option2Values" className="input" placeholder="S, M, L" />
        </div>
      </fieldset>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="mb-1 block font-semibold">정가</span>
          <input name="listPrice" type="number" min={0} step={10} className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">판매가</span>
          <input name="salePrice" type="number" min={100} step={10} className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">재고 (조합당)</span>
          <input name="stock" type="number" min={0} defaultValue={50} className="input" />
        </label>
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full bg-indigo-700 hover:bg-indigo-800">
        등록하기
      </button>
    </form>
  );
}
