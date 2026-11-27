import Link from "next/link";
import { getMe } from "@/lib/auth";
import { sellerOf } from "@/lib/seller/seller";
import { Logo } from "@/components/Logo";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MobileTabBar } from "@/components/client/NavLinks";
import { SellerNav } from "@/components/client/SellerNav";

export const metadata = { title: "셀러센터 - YangPang", robots: { index: false, follow: false } };

/**
 * 셀러센터 공통 틀 (Java seller/layout.html).
 * 입점 신청·심사 안내는 Java처럼 쇼핑 화면 틀(머리말·꼬리말) 안에 보이므로,
 * 승인된 판매자(SELLER 역할 + 판매 중/정지 중)가 아니면 쇼핑 틀을 씌운다.
 */
export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  const seller = me ? await sellerOf(me.id) : null;
  if (!me || !me.isSeller || !seller || !seller.operating) {
    return (
      <>
        <Header />
        {children}
        <Footer />
        <MobileTabBar />
      </>
    );
  }
  return (
    <div className="font-plain min-h-screen bg-gray-100 text-sm md:flex">
      <aside className="bg-indigo-950 text-indigo-200 md:min-h-screen md:w-56 md:shrink-0">
        <div className="flex items-center justify-between px-4 py-4 md:block">
          <Link href="/seller" className="text-lg font-black text-white" aria-label="YangPang 셀러센터">
            <Logo variant="yp-logo--dark" /> <span className="text-indigo-300">셀러센터</span>
          </Link>
          <Link href="/" className="text-xs text-indigo-300 hover:text-white md:mt-1 md:block">
            쇼핑몰로 ›
          </Link>
        </div>
        <p className="hidden px-4 pb-3 text-xs text-indigo-300 md:block">{seller.name + " · " + seller.sellerTypeLabel}</p>
        <SellerNav />
        <p className="hidden px-4 pt-6 text-xs text-indigo-400 md:block">연구용 데모 · 정산·광고비는 모의 금액</p>
      </aside>
      <div className="min-w-0 flex-1 p-4 md:p-8">{children}</div>
    </div>
  );
}
