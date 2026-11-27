"use client";

import Link from "next/link";
import { useEffect } from "react";

/** 예상하지 못한 오류 (Spring 기본 오류 화면 대신) */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex-1">
      <div className="container-page py-24 text-center">
        <p className="text-5xl">🐑</p>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">잠시 문제가 생겼어요</h1>
        <p className="mt-2 text-sm text-gray-500">잠시 뒤 다시 시도해 주세요. 같은 문제가 계속되면 고객센터로 알려 주세요.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={reset} className="btn-outline">다시 시도</button>
          <Link href="/" className="btn-primary">홈으로</Link>
        </div>
      </div>
    </main>
  );
}
