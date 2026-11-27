import Link from "next/link";
import type { ReactNode } from "react";

/** 아이콘 모양 (24px 격자, 1.75px 선) */
const ICONS = {
  box: "M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z M3 7.5 12 12l9-4.5 M12 12v9",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  ticket: "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M14 6v12",
  chat: "M4 5h16v11H8l-4 4z",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  coin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9 9.5h4.5a2 2 0 0 1 0 4H9V7v10",
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10 21a2 2 0 0 0 4 0",
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5",
} as const;

/** 빈 화면 공통: 아이콘 + 한 줄 + (선택) 행동 버튼. as="li"면 목록 안에 바로 넣을 수 있다 */
export function EmptyState({
  children,
  icon = "box",
  action,
  as = "div",
}: {
  children: ReactNode;
  icon?: keyof typeof ICONS;
  action?: { href: string; label: string };
  as?: "div" | "li";
}) {
  const Tag = as;
  return (
    <Tag className="card flex list-none flex-col items-center px-6 py-14 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400" aria-hidden="true">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d={ICONS[icon]} />
        </svg>
      </span>
      <p className="text-sm text-gray-500">{children}</p>
      {action && (
        <Link href={action.href} className="btn-outline mt-5 px-6">
          {action.label}
        </Link>
      )}
    </Tag>
  );
}
