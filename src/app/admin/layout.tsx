import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AdminNav } from "@/components/client/AdminNav";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "관리자 - YangPang", robots: { index: false, follow: false } };

/**
 * 관리자 화면 공통 틀 (Java admin/layout.html).
 * /admin/** 는 ADMIN 역할만 (Java SecurityConfig): 로그인 안 했으면 로그인 화면, 권한이 없으면 홈으로.
 * 각 화면도 requireAdmin()을 다시 부른다 (서버 액션은 layout을 거치지 않으므로).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="font-plain flex-1 bg-gray-100 text-sm md:flex">
      <aside className="bg-gray-900 text-gray-300 md:min-h-screen md:w-56 md:shrink-0">
        <div className="flex items-center justify-between px-4 py-4 md:block">
          <Link href="/admin" className="text-lg font-black text-white" aria-label="YangPang 관리자">
            <Logo variant="yp-logo--dark" /> <span className="text-brand-500">관리자</span>
          </Link>
          <Link href="/" className="text-xs text-gray-400 hover:text-white md:mt-1 md:block">
            쇼핑몰로 ›
          </Link>
        </div>
        <AdminNav />
        <p className="hidden px-4 pt-6 text-xs text-gray-500 md:block">회원·전시·CS 관리는 이후 단계에서 추가됩니다</p>
      </aside>
      <div className="min-w-0 flex-1 p-4 md:p-8">{children}</div>
    </div>
  );
}
