"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 셀러센터 왼쪽 메뉴 (Java seller/layout.html). 지금 화면 메뉴를 강조한다 */
const MENU: [string, string, string][] = [
  ["dashboard", "/seller", "홈"],
  ["offers", "/seller/offers", "판매 상품"],
  ["new", "/seller/products/new", "새 상품 등록"],
  ["catalog", "/seller/catalog", "기존 상품에 판매 추가"],
  ["orders", "/seller/orders", "주문 처리"],
  ["claims", "/seller/claims", "반품·교환 검수"],
  ["inquiries", "/seller/inquiries", "상품문의"],
  ["ads", "/seller/ads", "광고"],
  ["stats", "/seller/stats", "판매 통계"],
  ["settlements", "/seller/settlements", "정산"],
];

function activeOf(path: string): string {
  if (path === "/seller") return "dashboard";
  if (path.startsWith("/seller/products")) return "new";
  return MENU.find(([, href]) => href !== "/seller" && path.startsWith(href))?.[0] ?? "";
}

export function SellerNav() {
  const active = activeOf(usePathname());
  return (
    <nav className="no-scrollbar flex gap-0.5 overflow-x-auto px-2 py-2 md:block md:space-y-0.5 md:px-3 md:py-1">
      {MENU.map(([key, href, label]) => (
        <Link
          key={key}
          href={href}
          className={`block shrink-0 rounded-lg px-3 py-2 transition-colors ${active === key ? "bg-white/10 font-bold text-white shadow-[inset_3px_0_0_var(--color-sea-200)]" : "text-sea-100/80 hover:bg-white/5 hover:text-white"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
