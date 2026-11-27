import type { Metadata, Viewport } from "next";
import "./globals.css";
import { headers } from "next/headers";
import { ToastProvider } from "@/components/client/Toast";
import { peekFlash } from "@/lib/flash";
import { runSimulatorInBackground } from "@/lib/sim/background";
import { currentSeason } from "@/lib/season";

export const metadata: Metadata = {
  title: "YangPang - 연구용 쇼핑몰 데모",
  robots: { index: false, follow: false },
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" } },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const flash = await peekFlash();
  // 서버가 늘 켜져 있지 않으므로, 화면을 열 때마다(최대 수 초에 한 번) 밀린 시뮬레이터 작업을 뒤에서 따라잡는다
  runSimulatorInBackground();
  const path = (await headers()).get("x-yp-path") ?? "";
  const isAdmin = path.startsWith("/admin");
  // 시즌 장식은 쇼핑 화면에만 (셀러센터·관리자는 업무 화면이라 기본 디자인)
  const season = isAdmin || path.startsWith("/seller") ? null : await currentSeason();
  return (
    <html lang="ko" data-season={season ?? undefined}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Noto+Sans+KR:wght@400;500;700;800&display=swap"
        />
        {/* 본문 글꼴 Pretendard (SIL OFL), 쓰는 글자만 나눠 받는 dynamic-subset */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body className="flex min-h-screen flex-col">
        <ToastProvider initial={flash}>
          {/* 연구용 데모 안내 (기획서 11장: 모든 화면 상시 노출) */}
          {/* Java처럼 관리자 화면에는 안내 띠를 두지 않는다 */}
          {!isAdmin && <div className="yp-topbar bg-gray-900 py-1.5 text-center text-xs text-gray-200">
            <span className="md:hidden">연구용 데모 · 판매·결제 없음 · 모든 정보는 가짜</span>
            <span className="hidden md:inline">연구용 데모 서비스입니다 · 실제로 판매하거나 결제하지 않으며 모든 정보는 가짜입니다</span>
          </div>}
          {/* 쇼핑 화면의 머리말·꼬리말은 (shop)/layout.tsx, 셀러센터·관리자는 각자의 layout */}
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
