import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MobileTabBar } from "@/components/client/NavLinks";
import { ChatWidget } from "@/components/client/ChatWidget";
import { aiEnabled } from "@/lib/ai/client";

/** 쇼핑 화면 공통 틀 (Java fragments/layout.html). 셀러센터·관리자는 따로 */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      {children}
      <Footer />
      <MobileTabBar />
      {/* AI 쇼핑 도우미 (API 키가 있을 때만) */}
      {aiEnabled() && <ChatWidget />}
    </>
  );
}
