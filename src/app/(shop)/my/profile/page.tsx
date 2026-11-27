import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { MyNav } from "@/components/MyNav";
import { changePasswordAction, updateProfileAction } from "@/app/actions/my";

export const metadata = { title: "회원정보 - YangPang" };

/** 회원정보 · 비밀번호 변경 (Java MyPageController.profile) */
export default async function ProfilePage() {
  const me = await requireMe();
  const m = (await sql`select email, phone, name, marketing_agreed from member where id = ${me.id}`)[0];
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="profile" />
        <section className="min-w-0 max-w-lg flex-1 space-y-8 text-sm">
          <div>
            <h1 className="mb-4 text-2xl font-extrabold tracking-tight">회원정보</h1>
            <p className="mb-4 flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3 text-sm">
              <span>
                <b>성인 인증</b> <span className="text-xs text-gray-500">{me.adultVerified ? "인증됨 (1년 유효, 모의)" : "19세 이상 상품을 보려면 필요해요"}</span>
              </span>
              {!me.adultVerified && (
                <Link href="/adult-verify?continue=%2Fmy%2Fprofile" className="btn-outline h-8 px-3 text-xs">인증하기</Link>
              )}
            </p>
            <form action={updateProfileAction} className="space-y-3">
              <div>
                <span className="mb-1 block font-semibold">이메일(아이디)</span>
                <p className="rounded-lg bg-gray-50 px-3 py-2.5 text-gray-600">{m.email}</p>
              </div>
              <div>
                <span className="mb-1 block font-semibold">휴대폰</span>
                <p className="rounded-lg bg-gray-50 px-3 py-2.5 text-gray-600">{m.phone}</p>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold">이름</span>
                <input name="name" defaultValue={m.name} className="input" maxLength={20} />
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="marketingAgreed" value="true" defaultChecked={m.marketing_agreed} className="h-4 w-4 accent-brand-600" />
                마케팅 정보 수신 동의
              </label>
              <button type="submit" className="btn-primary">저장</button>
            </form>
          </div>

          <div>
            <h2 className="mb-4 text-lg font-extrabold tracking-tight">비밀번호 변경</h2>
            <form action={changePasswordAction} className="space-y-3">
              <input type="password" name="currentPassword" placeholder="현재 비밀번호" className="input" autoComplete="current-password" required />
              <input type="password" name="newPassword" placeholder="새 비밀번호 (영문·숫자·특수문자 8~20자)" className="input" autoComplete="new-password" required />
              <input type="password" name="newPasswordConfirm" placeholder="새 비밀번호 확인" className="input" autoComplete="new-password" required />
              <button type="submit" className="btn-outline">비밀번호 변경</button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
