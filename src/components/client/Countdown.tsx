"use client";

import { useEffect, useState } from "react";

/** 남은 시간 카운트다운 (화면을 그린 시점 기준 남은 밀리초). "1일 03:12:09" */
export function Countdown({ millis }: { millis: number }) {
  const [text, setText] = useState("--:--:--");
  useEffect(() => {
    const end = Date.now() + millis;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const left = Math.max(0, Math.floor((end - Date.now()) / 1000));
      const d = Math.floor(left / 86400),
        h = Math.floor((left % 86400) / 3600),
        m = Math.floor((left % 3600) / 60),
        s = left % 60;
      setText((d > 0 ? d + "일 " : "") + [h, m, s].map((x) => String(x).padStart(2, "0")).join(":"));
      if (left > 0) timer = setTimeout(tick, 1000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [millis]);
  return <span data-countdown>{text}</span>;
}
