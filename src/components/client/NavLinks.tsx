"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU: [string, string][] = [
  ["오늘의 특가", "/deals"],
  ["양팡 랭킹", "/ranking"],
  ["프레시", "/fresh"],
  ["브랜드관", "/brands"],
  ["리퍼마켓", "/refurb"],
  ["양팡직구", "/global"],
  ["기획전", "/events"],
  ["쿠폰존", "/coupons"],
  ["양팡플러스", "/plus"],
];

/** PC 메뉴 줄 (지금 위치 표시) */
export function MenuBar({ holiday = false }: { holiday?: boolean }) {
  const path = usePathname();
  const menu: [string, string][] = holiday ? [["홀리데이 기프트", "/holiday"], ...MENU] : MENU;
  return (
    <nav className="hidden md:block" aria-label="주요 메뉴">
      <div className="container-page flex h-11 items-center gap-7 text-[15px] font-medium">
        {menu.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            className={`flex h-full items-center gap-1.5 border-b-2 hover:text-brand-600 ${
              path.startsWith(href) ? "border-brand-600 font-bold text-brand-600" : "border-transparent text-gray-800"
            } ${href === "/holiday" && !path.startsWith(href) ? "font-bold text-evergreen-700" : ""}`}
          >
            {href === "/holiday" && <span aria-hidden="true">🎁</span>}
            {label}
            {href === "/holiday" && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" />}
          </Link>
        ))}
      </div>
    </nav>
  );
}

const TABS: [string, string, string][] = [
  ["홈", "/", "M4 11l8-7 8 7v9H4z"],
  ["카테고리", "/categories", "M4 6h16M4 12h16M4 18h10"],
  ["검색", "/search", "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5"],
  ["찜", "/my/wishlist", "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"],
  ["마이", "/my", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6"],
];

/** 모바일 하단 탭바: 화면 위에 떠 있는 알약. 자기 구매 바가 바닥에 붙는 화면(상품 상세·장바구니·주문서)에서는 숨긴다 */
export function MobileTabBar() {
  const path = usePathname();
  if (/^\/products\/\d+$/.test(path) || path === "/cart" || path.startsWith("/checkout")) return null;
  return (
    <nav aria-label="하단 메뉴" className="fixed inset-x-4 bottom-3 z-40 grid h-16 grid-cols-5 rounded-full bg-gray-900 px-1.5 text-[10px] shadow-lg shadow-gray-900/20 md:hidden">
      {TABS.map(([label, href, d]) => {
        const on =
          href === "/" ? path === "/" : href === "/my" ? path.startsWith("/my") && !path.startsWith("/my/wishlist") : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-col items-center justify-center gap-0.5 ${on ? "font-bold text-brand-300" : "font-medium text-gray-300"}`}
            aria-current={on ? "page" : undefined}
          >
            <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={d} />
            </svg>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
