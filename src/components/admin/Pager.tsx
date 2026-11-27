import Link from "next/link";

/** 페이지 번호 목록 (Java web.Paging: 현재 페이지 주변 최대 10개, 1부터) */
export function pageNumbers(totalPages: number, current: number): number[] {
  const total = Math.max(totalPages, 1);
  const start = Math.max(1, Math.min(current - 4, total - 9));
  const end = Math.min(total, start + 9);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/** 관리자·셀러센터 목록 아래 페이지 이동 (totalPages가 2 이상일 때만) */
export function Pager({ totalPages, page, href }: { totalPages: number; page: number; href: (n: number) => string }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-4 flex flex-wrap gap-1">
      {pageNumbers(totalPages, page).map((n) => (
        <Link key={n} href={href(n)} className={`min-w-8 rounded-lg px-2.5 py-1.5 text-center tabular-nums ${n === page ? "bg-gray-900 font-bold text-white" : "bg-white ring-1 ring-gray-200 hover:bg-gray-50"}`}>
          {n}
        </Link>
      ))}
    </nav>
  );
}

/** ?a=1&b=… 주소 (값이 비면 뺀다) */
export function qs(path: string, params: Record<string, string | number | boolean | null | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}
