import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { currentSeason } from "@/lib/season";

export const metadata = { title: "페이지를 찾을 수 없습니다 - YangPang" };

/**
 * 없는 주소 (Java error/404.html, 쇼핑 화면 틀 안에 보인다).
 * 루트에 있어서 (shop) 틀이 안 씌워지므로 머리말·꼬리말을 직접 붙인다.
 */
export default async function NotFound() {
  const holiday = (await currentSeason()) === "holiday";
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-page py-24 text-center">
          {holiday && <p className="mb-6 text-xs font-bold tracking-[0.25em] text-evergreen-700">✦ HAPPY HOLIDAYS ✦</p>}
          <p className="relative mx-auto inline-block text-6xl leading-none">
            🐑
            {/* 시즌: 직접 그린 산타 모자 */}
            {holiday && (
              <svg className="absolute -top-6 left-1/2 h-10 w-12 -translate-x-[30%] -rotate-12" viewBox="0 0 48 40" aria-hidden="true">
                <path d="M6 31C10 15 21 5 36 8c-3 5-3 11 1 16L6 31z" fill="#d6283b" />
                <path d="M21 9c6-2 11-2 15-1" stroke="#b01e30" strokeWidth="2" fill="none" strokeLinecap="round" />
                <rect x="3" y="27" width="34" height="9" rx="4.5" fill="#fff" stroke="#e5e7eb" />
                <circle cx="39" cy="24" r="5" fill="#fff" stroke="#e5e7eb" />
              </svg>
            )}
          </p>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">아직 준비 중인 페이지예요</h1>
          <p className="mt-2 text-sm text-gray-500">
            양팡은 뼈대부터 차근차근 만들고 있는 연구용 데모입니다.
            <br />이 화면은 다음 단계에서 추가될 예정이에요.
          </p>
          <Link href="/" className="btn-primary mt-6">홈으로</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
