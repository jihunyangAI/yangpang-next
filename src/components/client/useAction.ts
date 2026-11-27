"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useToast } from "./Toast";

type Result<T> = { ok: true; data: T; message?: string } | { ok: false; error: string } | { ok: false; login: string };

/** 서버 액션 결과 처리: 오류 문구 → 토스트, 로그인 필요 → 로그인 화면, 성공 문구 → 토스트 */
export function useAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const back = () => (typeof window === "undefined" ? "/" : window.location.pathname + window.location.search);

  function handle<T>(r: Result<T>, onOk?: (data: T) => void) {
    if (r.ok) {
      if (r.message) toast(r.message);
      onOk?.(r.data);
    } else if ("login" in r) {
      router.push(r.login);
    } else {
      toast(r.error);
    }
  }

  function exec<T>(fn: () => Promise<Result<T>>, onOk?: (data: T) => void) {
    start(async () => handle(await fn(), onOk));
  }

  return { exec, pending, back, router, toast };
}
