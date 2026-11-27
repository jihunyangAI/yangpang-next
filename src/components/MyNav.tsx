/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getMe } from "@/lib/auth";
import { num } from "@/lib/format";
import { fmtDate, fmtDay } from "@/lib/kst";
import { statusLabel, step } from "@/lib/order-status";
import type { OrderWithItems } from "@/lib/my-orders";

const MENU: [string, string, string][] = [
  ["home", "/my", "마이양팡 홈"],
  ["notifications", "/my/notifications", "알림함"],
  ["emails", "/my/emails", "메일함(모의)"],
  ["orders", "/my/orders", "주문목록·배송조회"],
  ["subscriptions", "/my/subscriptions", "정기배송"],
  ["claims", "/my/claims", "취소·반품·교환"],
  ["wishlist", "/my/wishlist", "찜·최근 본 상품"],
  ["reviews", "/my/reviews", "리뷰 관리"],
  ["coupons", "/my/coupons", "쿠폰함"],
  ["cash", "/my/cash", "양팡캐시"],
  ["plus", "/my/plus", "양팡플러스"],
  ["partners", "/partners", "파트너스"],
  ["invite", "/my/invite", "친구초대"],
  ["addresses", "/my/addresses", "배송지 관리"],
  ["cs", "/cs/inquiries", "1:1 문의"],
  ["profile", "/my/profile", "회원정보"],
];

/** 마이양팡 메뉴 */
export async function MyNav({ active }: { active: string }) {
  const me = await getMe();
  const cls = (on: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 md:rounded-none md:border-0 md:px-0 md:py-2 ${on ? "border-brand-600 bg-brand-50 font-bold text-brand-700 md:bg-transparent" : "border-gray-200 text-gray-600 hover:text-gray-900"}`;
  return (
    <nav className="no-scrollbar mb-4 flex gap-2 overflow-x-auto text-sm md:mb-0 md:w-48 md:shrink-0 md:flex-col md:gap-0">
      <p className="mb-3 hidden text-lg font-bold md:block">마이양팡</p>
      {MENU.map(([k, href, label]) => (
        <Link key={k} href={href} className={cls(active === k)}>{label}</Link>
      ))}
      {me?.isBiz && <Link href="/my/biz" className={cls(active === "biz")}>비즈 · 세금계산서</Link>}
    </nav>
  );
}

/** 주문 한 건 카드 (주문목록·마이양팡 홈 공용) */
export function OrderCard({ o }: { o: OrderWithItems }) {
  const s = step(o.status);
  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 text-sm">
        <span><b>{fmtDate(o.ordered_at)}</b> 주문</span>
        <Link href={`/my/orders/${o.order_no}`} className="text-brand-700 hover:underline">주문 상세 ›</Link>
      </div>
      <div className="px-4 py-3">
        <p className={`mb-2 text-sm font-bold ${s < 0 ? "text-gray-400" : s >= 5 ? "text-gray-900" : "text-arrival"}`}>
          <span>{statusLabel(o.status)}</span>
          {s >= 1 && s < 5 && o.items.length > 0 && <span className="font-normal"> · {fmtDay(o.items[0].promised_date)} 도착 예정</span>}
        </p>
        <ul className="space-y-2">
          {o.items.slice(0, 2).map((i) => (
            <li key={i.id} className="flex gap-3">
              <Link href={`/products/${i.product_id}`} className="h-14 w-14 shrink-0 overflow-hidden rounded bg-gray-100">
                <img src={i.image_url ?? ""} alt="" className="h-full w-full object-cover" />
              </Link>
              <div className="min-w-0 text-sm">
                <p className="line-clamp-1">{i.product_name}</p>
                <p className="text-xs text-gray-500">
                  {i.option_text && <span>{i.option_text} · </span>}
                  <span>{num(i.line_amount)}원 · {i.quantity}개</span>
                </p>
              </div>
            </li>
          ))}
        </ul>
        {o.items.length > 2 && <p className="mt-2 text-xs text-gray-500">외 {o.items.length - 2}개 상품</p>}
      </div>
    </div>
  );
}
