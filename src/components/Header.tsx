import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./Logo";
import { SearchBox } from "./client/SearchBox";
import { MenuBar } from "./client/NavLinks";
import { layoutData } from "@/lib/layout-data";
import { logoutAction } from "@/app/actions/auth";
import { currentSeason } from "@/lib/season";

/** 헤더 (PC·모바일 공통) — 디자인 시안 C */
export async function Header() {
  const { me, roots, cartCount, unread } = await layoutData();
  const rootOptions = roots.map((r) => ({ id: r.id, name: r.name }));
  const holiday = (await currentSeason()) === "holiday";
  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur">
      {/* PC 상단 유틸 바 */}
      <div className="hidden md:block">
        <div className="container-page flex h-8 items-center justify-end gap-4 text-xs text-gray-500">
          {!me ? (
            <>
              <Link href="/login" className="hover:text-gray-900">로그인</Link>
              <Link href="/signup" className="hover:text-gray-900">회원가입</Link>
            </>
          ) : (
            <>
              <span>
                <b className="text-gray-800">{me.name}</b>님
              </span>
              {me.isPlus && (
                <Link href="/my/plus" className="badge bg-sea-100 text-sea-700">양팡플러스</Link>
              )}
              {me.isAdmin && (
                <Link href="/admin" className="font-bold text-brand-700 hover:underline">관리자</Link>
              )}
              {me.isSeller && (
                <Link href="/seller" className="font-bold text-sea-600 hover:underline">셀러센터</Link>
              )}
              <form action={logoutAction} className="inline">
                <button type="submit" className="hover:text-gray-900">로그아웃</button>
              </form>
            </>
          )}
          <Link href="/cs" className="hover:text-gray-900">고객센터</Link>
        </div>
      </div>

      <div className="container-page flex h-14 items-center gap-3 md:h-[72px] md:gap-5">
        {/* 로고 */}
        <Link href="/" className="shrink-0 text-[26px] md:text-[34px]" aria-label="YangPang 홈">
          <Logo />
        </Link>

        {/* 카테고리 메가메뉴 (PC) */}
        <div className="group relative hidden md:block">
          <button type="button" className="flex h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-gray-800 ring-1 ring-gray-300 hover:ring-gray-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            카테고리
          </button>
          <div className="invisible absolute left-0 top-full z-50 flex pt-2 opacity-0 transition group-hover:visible group-hover:opacity-100">
            <ul className="w-52 rounded-l-xl border border-gray-200 bg-white py-3 text-sm shadow-lg">
              {roots.map((top) => (
                <li key={top.id} className="group/top">
                  <Link href={`/category/${top.id}`} className="block px-5 py-2 hover:bg-brand-50 hover:font-bold hover:text-brand-700">
                    {top.name}
                  </Link>
                  {/* 하위 카테고리 패널 */}
                  <div className="absolute left-52 top-2 hidden h-[calc(100%-0.5rem)] min-h-[480px] w-[580px] rounded-r-xl border border-l-0 border-gray-200 bg-white p-7 shadow-lg group-hover/top:block">
                    <p className="mb-5 text-lg font-extrabold">{top.name}</p>
                    <div className="grid grid-cols-3 gap-6">
                      {top.children.map((mid) => (
                        <div key={mid.id}>
                          <Link href={`/category/${mid.id}`} className="mb-2 block font-bold text-gray-900 hover:text-brand-700">
                            {mid.name}
                          </Link>
                          {mid.children.map((small) => (
                            <Link key={small.id} href={`/category/${small.id}`} className="block py-1 text-gray-500 hover:text-brand-700 hover:underline">
                              {small.name}
                            </Link>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 검색 (PC: 가운데) */}
        <Suspense fallback={<div className="hidden h-11 flex-1 md:block" />}>
          <SearchBox roots={rootOptions} />
        </Suspense>

        {/* 오른쪽 아이콘 */}
        <nav className="ml-auto flex items-center gap-1 md:ml-0" aria-label="내 메뉴">
          {me && (
            <Link href="/my/notifications" aria-label="알림" className="relative flex h-11 w-11 items-center justify-center rounded-lg text-gray-800 hover:bg-gray-100">
              <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10 21a2 2 0 0 0 4 0" />
              </svg>
              {unread > 0 && (
                <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
          )}
          <Link href="/my" aria-label="마이양팡" className="hidden h-11 w-11 items-center justify-center rounded-lg text-gray-800 hover:bg-gray-100 md:flex">
            <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
            </svg>
          </Link>
          {/* 장바구니: 모바일은 아이콘, PC는 청회색 알약 */}
          <Link href="/cart" aria-label="장바구니"
            className="relative flex h-11 w-11 items-center justify-center rounded-lg text-gray-800 md:w-auto md:gap-1.5 md:bg-sea-600 md:px-4 md:text-sm md:font-bold md:text-white md:hover:bg-sea-700">
            <svg className="h-[22px] w-[22px] md:h-5 md:w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.4 11h11l2-8H6.2" />
              <circle cx="9" cy="20" r="1.5" />
              <circle cx="18" cy="20" r="1.5" />
            </svg>
            <span className="hidden md:inline">장바구니</span>
            <span data-cart-count
              className={`absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white md:static md:bg-white md:text-sea-700 ${cartCount === 0 ? "hidden" : ""}`}>
              {cartCount}
            </span>
          </Link>
        </nav>
      </div>

      {/* 모바일 검색 줄 */}
      <div className="container-page pb-3 md:hidden">
        <Suspense fallback={<div className="h-11" />}>
          <SearchBox mobile />
        </Suspense>
      </div>

      {/* PC 메뉴 줄 */}
      <MenuBar holiday={holiday} />
    </header>
  );
}
