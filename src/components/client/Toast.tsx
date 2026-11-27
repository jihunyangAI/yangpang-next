"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/** 화면 아래 잠깐 뜨는 알림 (Java app.js showToast + flashMessage) */
const ToastContext = createContext<(message: React.ReactNode) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ initial, children }: { initial: string | null; children: React.ReactNode }) {
  const [message, setMessage] = useState<React.ReactNode | null>(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((m: React.ReactNode) => {
    setMessage(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 2500);
  }, []);

  useEffect(() => {
    if (initial) {
      // 서버가 넘긴 한 번짜리 문구는 보여 준 뒤 쿠키를 지운다
      document.cookie = "yp_flash=; Max-Age=0; path=/";
      show(initial);
    }
  }, [initial, show]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div id="toast" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8">
        {message != null &&
          (typeof message === "string" ? (
            <div className="pointer-events-auto rounded-lg bg-gray-900/95 px-5 py-3 text-sm font-medium text-white shadow-lg">{message}</div>
          ) : (
            message
          ))}
      </div>
    </ToastContext.Provider>
  );
}
