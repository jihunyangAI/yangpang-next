"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveAddressAction, type AddressFormState } from "@/app/actions/address";

const ENTRANCE: [string, string][] = [
  ["FREE", "자유출입 가능"],
  ["PASSWORD", "공동현관 비밀번호"],
  ["CALL", "경비실 호출"],
  ["ETC", "기타"],
];

/** 배송지 입력 폼 (Java my/address-form) */
export function AddressForm({ addressId, initial, continueUrl }: { addressId: number | null; initial: AddressFormState; continueUrl: string | null }) {
  const [state, action, pending] = useActionState(saveAddressAction.bind(null, addressId), initial);
  const v = state.values;
  const err = (k: keyof AddressFormState["errors"]) => state.errors[k];
  // 오류로 다시 그릴 때 입력값을 유지하도록 key로 새로 만든다
  const k = JSON.stringify(v);
  return (
    <form action={action} noValidate className="space-y-3" key={k}>
      {continueUrl != null && <input type="hidden" name="continue" value={continueUrl} />}

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block font-semibold">받는 분</span>
          <input name="recipient" defaultValue={v.recipient} className="input" />
          <span className="text-xs text-sale">{err("recipient")}</span>
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">배송지 이름 <span className="font-normal text-gray-400">(선택)</span></span>
          <input name="label" defaultValue={v.label} className="input" placeholder="집, 회사" />
          <span className="text-xs text-sale">{err("label")}</span>
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block font-semibold">연락처</span>
        <input name="phone" type="tel" defaultValue={v.phone} className="input" placeholder="010-0000-0000" />
        <span className="text-xs text-sale">{err("phone")}</span>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">우편번호</span>
        <input name="zipcode" defaultValue={v.zipcode} className="input w-32" inputMode="numeric" maxLength={5} placeholder="00000" />
        <span className="block text-xs text-sale">{err("zipcode")}</span>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">주소</span>
        <input name="address1" defaultValue={v.address1} className="input" placeholder="시·도부터 입력 (예: 서울특별시 ...)" />
        <span className="text-xs text-sale">{err("address1")}</span>
        <span className="block text-xs text-gray-400">시·도 이름으로 배송 권역(수도권/지방/도서산간)을 정합니다</span>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">상세 주소</span>
        <input name="address2" defaultValue={v.address2} className="input" placeholder="동·호수" />
        <span className="text-xs text-sale">{err("address2")}</span>
      </label>

      <div>
        <span className="mb-1 block font-semibold">공동현관 출입 방법</span>
        <div className="flex flex-wrap gap-2">
          {ENTRANCE.map(([t, label]) => (
            <label key={t} className="flex items-center gap-1.5 rounded-md border border-gray-200 px-3 py-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" name="entranceType" value={t} defaultChecked={v.entranceType === t} className="accent-brand-600" />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <input name="entranceNote" defaultValue={v.entranceNote} className="input mt-2" placeholder="공동현관 비밀번호 등 (예: #1234*)" />
        <span className="text-xs text-sale">{err("entranceNote")}</span>
      </div>
      <label className="block">
        <span className="mb-1 block font-semibold">배송 요청사항</span>
        <input name="requestNote" defaultValue={v.requestNote} className="input" />
        <span className="text-xs text-sale">{err("requestNote")}</span>
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="makeDefault" value="true" defaultChecked={v.makeDefault} className="h-4 w-4 accent-brand-600" /> 기본 배송지로 설정
      </label>

      <div className="flex gap-2 pt-2">
        <Link href={continueUrl ?? "/my/addresses"} className="btn-outline flex-1">취소</Link>
        <button type="submit" className="btn-primary flex-1" disabled={pending}>저장</button>
      </div>
    </form>
  );
}
