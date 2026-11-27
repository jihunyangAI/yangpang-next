import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { currentSeason } from "@/lib/season";

/**
 * 로그인·회원가입·계정 찾기·성인 인증 공통 틀: 가운데 카드형.
 * 홀리데이 시즌에는 위쪽에 낮은 상록 띠(눈 내림)를 깔고 제목을 그 위에 흰 글자로 올린다.
 */
export async function AuthFrame({ title, width = "max-w-sm", children }: { title: string; width?: "max-w-sm" | "max-w-md"; children: ReactNode }) {
  const holiday = (await currentSeason()) === "holiday";
  return (
    <main className="flex-1 pb-14">
      {holiday ? (
        <div className="relative overflow-hidden bg-evergreen-900 pb-20 pt-9 text-center text-white">
          <div className="yp-snow" aria-hidden="true" />
          <p className="relative text-[11px] font-bold tracking-[0.25em] text-holly">✦ HAPPY HOLIDAYS ✦</p>
          <h1 className="relative mt-3 text-3xl">
            <Logo variant="yp-logo--dark" /> <span className="align-middle text-xl font-extrabold tracking-tight">{title}</span>
          </h1>
        </div>
      ) : (
        <h1 className="pb-6 pt-10 text-center text-3xl">
          <Logo /> <span className="align-middle text-xl font-extrabold tracking-tight text-gray-800">{title}</span>
        </h1>
      )}
      <div className={`relative mx-auto w-full ${width} px-4 ${holiday ? "-mt-12" : ""}`}>{children}</div>
    </main>
  );
}
