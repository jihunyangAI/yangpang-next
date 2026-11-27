"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 관리자 왼쪽 메뉴 (Java admin/layout.html). 지금 주소로 선택 메뉴를 고른다 */
const MENU: [string, string][] = [
  ["/admin", "대시보드"],
  ["/admin/products", "상품 관리"],
  ["/admin/categories", "카테고리"],
  ["/admin/sellers", "판매자"],
  ["/admin/settlements", "정산"],
  ["/admin/ads", "광고"],
  ["/admin/orders", "주문 관리"],
  ["/admin/claims", "취소·반품·교환"],
  ["/admin/inquiries", "상품문의"],
  ["/admin/cs", "고객센터"],
  ["/admin/emails", "보낸 메일(모의)"],
  ["/admin/coupons", "쿠폰"],
  ["/admin/deals", "오늘의 특가"],
  ["/admin/exhibitions", "기획전"],
  ["/admin/ranking", "랭킹 가중치"],
  ["/admin/synonyms", "검색 동의어"],
  ["/admin/home", "홈 화면 구성"],
  ["/admin/banners", "전시(배너)"],
  ["/admin/policies", "운영 기준값"],
  ["/admin/simulator", "시뮬레이터"],
];

/** /admin/faq 는 고객센터 메뉴에 속한다 (Java: faq.html active='cs') */
function activeOf(path: string): string {
  if (path === "/admin" || path === "/admin/") return "/admin";
  if (path.startsWith("/admin/faq")) return "/admin/cs";
  const hit = MENU.filter(([href]) => href !== "/admin" && (path === href || path.startsWith(href + "/")));
  return hit.length > 0 ? hit[0][0] : "";
}

export function AdminNav() {
  const active = activeOf(usePathname());
  return (
    <nav className="no-scrollbar flex gap-0.5 overflow-x-auto px-2 py-2 md:block md:space-y-0.5 md:px-3 md:py-3">
      {MENU.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          className={`block shrink-0 rounded-lg px-3 py-2 transition-colors ${active === href ? "bg-white/10 font-bold text-white shadow-[inset_3px_0_0_var(--color-brand-500)]" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
