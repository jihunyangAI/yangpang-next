"use client";

import Link from "next/link";
import { useActionState, useRef, useState, useTransition } from "react";
import { confirmSignupCodeAction, sendSignupCodeAction, signupAction, type PhoneMessage, type SignupState } from "@/app/actions/member";

const AGREE = ["agreeTerms", "agreePrivacy", "agreeAge", "agreeMarketing"] as const;

/** 회원가입 폼 (기획서 M-01, M-02). 오류가 있으면 입력값을 그대로 두고 칸 아래에 문구를 보여 준다 */
export function SignupForm({ initialInvite, inviteReward }: { initialInvite: string; inviteReward: string }) {
  const [state, action, submitting] = useActionState<SignupState, FormData>(signupAction, null);
  const v = state?.values;
  const err = state?.errors ?? {};
  const form = useRef<HTMLFormElement>(null);
  const [phoneMsg, setPhoneMsg] = useState<PhoneMessage | null>(null);
  const [pending, start] = useTransition();
  const [agree, setAgree] = useState<Record<string, boolean>>(() => Object.fromEntries(AGREE.map((k) => [k, v?.[k] ?? false])));
  const allOn = AGREE.every((k) => agree[k]);

  const field = (name: string) => (form.current?.elements.namedItem(name) as HTMLInputElement | null)?.value ?? "";
  const Err = ({ k }: { k: string }) => (err[k] ? <span className="mt-1 block text-xs text-sale">{err[k]}</span> : null);

  return (
    <form ref={form} action={action} noValidate className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 text-sm" key={state ? JSON.stringify(state.errors) : "new"}>
      <label className="block">
        <span className="mb-1 block font-semibold">이메일(아이디)</span>
        <input type="email" name="email" defaultValue={v?.email} className="input" placeholder="example@example.com" autoComplete="username" />
        <Err k="email" />
      </label>

      <label className="block">
        <span className="mb-1 block font-semibold">비밀번호</span>
        <input type="password" name="password" className="input" placeholder="영문·숫자·특수문자 포함 8~20자" autoComplete="new-password" />
        <Err k="password" />
      </label>

      <label className="block">
        <span className="mb-1 block font-semibold">비밀번호 확인</span>
        <input type="password" name="passwordConfirm" className="input" autoComplete="new-password" />
        <Err k="passwordConfirm" />
      </label>

      <label className="block">
        <span className="mb-1 block font-semibold">이름</span>
        <input type="text" name="name" defaultValue={v?.name} className="input" autoComplete="name" />
        <Err k="name" />
      </label>

      <div>
        <span className="mb-1 block font-semibold">휴대폰 번호</span>
        <div className="flex gap-2">
          <input type="tel" name="phone" defaultValue={v?.phone} className="input" placeholder="010-0000-0000" autoComplete="tel" />
          <button type="button" className="btn-outline shrink-0" disabled={pending}
            onClick={() => start(async () => setPhoneMsg(await sendSignupCodeAction(field("phone"))))}>
            인증번호 받기
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <input type="text" name="verificationCode" defaultValue={v?.verificationCode} className="input" placeholder="인증번호 6자리" inputMode="numeric" maxLength={6} />
          <button type="button" className="btn-outline shrink-0" disabled={pending}
            onClick={() => start(async () => setPhoneMsg(await confirmSignupCodeAction(field("phone"), field("verificationCode"))))}>
            확인
          </button>
        </div>
        <div id="phone-msg" className="mt-1">
          {phoneMsg && (
            <p className={`text-xs ${phoneMsg.tone}`}>
              {phoneMsg.code != null ? (
                <>[모의 SMS] 인증번호 <b className="tracking-widest">{phoneMsg.code}</b> 가 발송되었습니다 (3분 안에 입력)</>
              ) : (
                phoneMsg.text
              )}
            </p>
          )}
        </div>
        <Err k="phone" />
        <Err k="verificationCode" />
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-semibold">친구초대 코드 <span className="font-normal text-gray-400">(선택)</span></span>
        <input type="text" name="inviteCode" defaultValue={v?.inviteCode ?? initialInvite} maxLength={12} className="input uppercase" placeholder="초대받은 코드 8자리" />
        <span className="mt-1 block text-xs text-gray-500">코드를 넣고 가입하면 양팡캐시 {inviteReward}원을 바로 드려요 (모의)</span>
        <Err k="inviteCode" />
      </label>

      <fieldset className="space-y-2 rounded-md bg-gray-50 p-3">
        <label className="flex items-center gap-2 border-b border-gray-200 pb-2 font-bold">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={allOn}
            onChange={(e) => setAgree(Object.fromEntries(AGREE.map((k) => [k, e.target.checked])))} /> 모두 동의합니다
        </label>
        {(
          [
            ["agreeTerms", "[필수] 이용약관 동의"],
            ["agreePrivacy", "[필수] 개인정보 수집·이용 동의"],
            ["agreeAge", "[필수] 만 14세 이상입니다"],
            ["agreeMarketing", "[선택] 마케팅 정보 수신 동의"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2">
            <input type="checkbox" name={k} className="h-4 w-4 accent-brand-600" checked={agree[k]}
              onChange={(e) => setAgree((a) => ({ ...a, [k]: e.target.checked }))} /> {label}
          </label>
        ))}
        {(["agreeTerms", "agreePrivacy", "agreeAge"] as const).map((k) => (err[k] ? <p key={k} className="text-xs text-sale">{err[k]}</p> : null))}
      </fieldset>

      <button type="submit" className="btn-primary w-full py-3 text-base" disabled={submitting}>가입하기</button>
      <p className="text-center text-xs text-gray-500">
        이미 회원이신가요? <Link href="/login" className="text-brand-700 underline">로그인</Link>
      </p>
    </form>
  );
}
