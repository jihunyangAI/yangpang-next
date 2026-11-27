import Link from "next/link";
import { recoveryCodeAction, recoveryVerifyAction } from "@/app/actions/member";

/** 아이디·비밀번호 찾기 화면 (찾기·재설정 두 주소가 같이 쓴다) */
export function FindAccountView({ tab, s, found, resetEmail, resetAction, notice }: {
  tab: "id" | "pw";
  s: { name: string | null; email: string | null; phone: string | null; code: string | null } | null;
  found: { maskedEmail: string; joinedAt: string }[] | null;
  resetEmail?: string | null;
  resetAction?: (f: FormData) => Promise<void>;
  notice?: string | null;
}) {
  const reset = resetAction != null;
  const tabClass = (on: boolean) => `rounded-full py-2 ${on ? "bg-white font-bold shadow-sm" : "text-gray-500"}`;
  return (
    <main className="flex-1 py-10">
      <div className="mx-auto w-full max-w-sm px-4 text-sm">
        <h1 className="mb-5 text-center text-2xl font-black">아이디·비밀번호 찾기</h1>

        <nav className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-gray-100 p-1 text-center">
          <Link href="/find-account?tab=id" className={tabClass(tab === "id")}>아이디(이메일) 찾기</Link>
          <Link href="/find-account?tab=pw" className={tabClass(tab === "pw")}>비밀번호 재설정</Link>
        </nav>

        {notice && <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-red-700">{notice}</p>}
        <div className="rounded-3xl bg-white p-5">
          {/* 아이디 찾기 결과 */}
          {found != null && (
            <>
              <p className="font-bold">휴대폰 인증으로 찾은 아이디</p>
              {found.length === 0 && <p className="mt-3 rounded-md bg-gray-50 p-3 text-gray-600">입력한 이름과 휴대폰 번호로 가입한 회원이 없어요.</p>}
              <ul className="mt-3 space-y-2">
                {found.map((f, i) => (
                  <li key={i} className="flex justify-between rounded-md bg-gray-50 p-3">
                    <b className="font-mono">{f.maskedEmail}</b>
                    <span className="text-xs text-gray-500">{f.joinedAt} 가입</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex gap-2">
                <Link href="/login" className="btn-primary h-10 flex-1">로그인</Link>
                <Link href="/find-account?tab=pw" className="btn-outline h-10 flex-1">비밀번호 재설정</Link>
              </div>
            </>
          )}

          {/* 새 비밀번호 */}
          {reset && (
            <form action={resetAction} className="space-y-3">
              <p><b>{resetEmail}</b> 계정의 새 비밀번호를 정해 주세요. (5분 안에)</p>
              <input type="password" name="password" required autoComplete="new-password" placeholder="새 비밀번호 (영문·숫자·특수문자 8~20자)" className="input" aria-label="새 비밀번호" />
              <input type="password" name="passwordConfirm" required autoComplete="new-password" placeholder="새 비밀번호 확인" className="input" aria-label="새 비밀번호 확인" />
              <button className="btn-primary h-11 w-full">비밀번호 바꾸기</button>
            </form>
          )}

          {/* 1단계: 정보 입력 */}
          {found == null && !reset && (
            <form action={recoveryCodeAction} className="space-y-3">
              <input type="hidden" name="mode" value={tab} />
              {tab === "id" && <input name="name" required maxLength={20} className="input" placeholder="이름" aria-label="이름" defaultValue={s?.name ?? ""} />}
              {tab === "pw" && <input type="email" name="email" required className="input" placeholder="가입한 이메일" aria-label="이메일" defaultValue={s?.email ?? ""} />}
              <div className="flex gap-2">
                <input name="phone" required inputMode="tel" maxLength={13} className="input" placeholder="휴대폰 번호 (010-0000-0000)" aria-label="휴대폰 번호" defaultValue={s?.phone ?? ""} />
                <button className="btn-outline h-11 shrink-0 px-3">{s != null ? "다시 받기" : "인증번호 받기"}</button>
              </div>
            </form>
          )}

          {/* 2단계: 인증번호 */}
          {found == null && !reset && s != null && s.code != null && (
            <form action={recoveryVerifyAction} className="mt-4 space-y-3 border-t border-gray-100 pt-4">
              <p className="rounded-md bg-brand-50 p-3 text-brand-700">
                [모의 SMS] 인증번호 <b className="tracking-widest">{s.code}</b> 가 발송되었어요 (3분 안에 입력, 실제 문자는 보내지 않아요)
              </p>
              <div className="flex gap-2">
                <input name="code" required inputMode="numeric" maxLength={6} className="input" placeholder="인증번호 6자리" aria-label="인증번호" />
                <button className="btn-primary h-11 shrink-0 px-4">확인</button>
              </div>
            </form>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-gray-500">
          <Link href="/login" className="underline">로그인으로 돌아가기</Link> · <Link href="/cs" className="underline">고객센터</Link>
        </p>
      </div>
    </main>
  );
}
