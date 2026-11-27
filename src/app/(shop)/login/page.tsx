import Link from "next/link";
import { AuthFrame } from "@/components/AuthFrame";
import { loginAction } from "@/app/actions/auth";

export const metadata = { title: "로그인 - YangPang" };

/** 기획서 7.3 테스트 계정 */
const TEST_ACCOUNTS = [
  { label: "일반 회원", email: "normal@example.com", description: "주문 이력이 있는 일반 회원" },
  { label: "양팡플러스 회원", email: "plus@example.com", description: "회원가·무료배송 혜택" },
  { label: "판매자", email: "seller@example.com", description: "셀러센터 (누리마켓)" },
  { label: "운영자", email: "admin@example.com", description: "관리자 화면 접근 가능" },
];
const TEST_PASSWORD = process.env.DEMO_TEST_PASSWORD ?? "yangpang1234!";
const SHOW_TEST_LOGIN = process.env.DEMO_SHOW_TEST_LOGIN !== "false";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const cont = typeof sp.continue === "string" ? sp.continue : null;
  return (
    <AuthFrame title="로그인">

        <form action={loginAction} className="card space-y-3 p-6">
          {sp.error !== undefined && <div className="rounded-lg bg-brand-50 px-3 py-2.5 text-sm font-medium text-brand-700">이메일 또는 비밀번호가 맞지 않습니다.</div>}
          {sp.logout !== undefined && <div className="rounded-lg bg-gray-100 px-3 py-2.5 text-sm text-gray-700">로그아웃되었습니다.</div>}
          {cont && <input type="hidden" name="continue" value={cont} />}
          <label className="block">
            <span className="sr-only">이메일</span>
            <input type="email" name="email" required autoComplete="username" placeholder="아이디(이메일)" className="input" />
          </label>
          <label className="block">
            <span className="sr-only">비밀번호</span>
            <input type="password" name="password" required autoComplete="current-password" placeholder="비밀번호" className="input" />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" name="remember" className="h-4 w-4 accent-brand-600" /> 자동 로그인
          </label>
          <button type="submit" className="btn-primary w-full py-3 text-base">로그인</button>
          <div className="flex justify-center gap-4 pt-1 text-xs text-gray-500">
            <Link href="/find-account" className="hover:underline">아이디·비밀번호 찾기</Link>
            <Link href="/signup" className="hover:underline">회원가입</Link>
          </div>
        </form>

        {/* 테스트 계정 빠른 로그인 (기획서 M-08, 연구용 편의 기능) */}
        {SHOW_TEST_LOGIN && (
          <section className="mt-6 rounded-xl border border-dashed border-gray-300 bg-white/60 p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900"><span className="badge bg-gray-900 text-white">TEST</span>테스트 계정으로 바로 로그인</p>
            <div className="space-y-2">
              {TEST_ACCOUNTS.map((acc) => (
                <form key={acc.email} action={loginAction}>
                  <input type="hidden" name="email" value={acc.email} />
                  <input type="hidden" name="password" value={TEST_PASSWORD} />
                  {cont && <input type="hidden" name="continue" value={cont} />}
                  <button type="submit" className="flex w-full items-center justify-between card bg-white px-3.5 py-2.5 text-left text-sm transition-colors hover:border-brand-600">
                    <span>
                      <b>{acc.label}</b>
                      <span className="block text-xs text-gray-500">{acc.email}</span>
                    </span>
                    <span className="text-xs text-gray-400">{acc.description}</span>
                  </button>
                </form>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-500">
              모든 테스트 계정 비밀번호: <code>{TEST_PASSWORD}</code>
            </p>
          </section>
        )}
    </AuthFrame>
  );
}
