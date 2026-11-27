"use client";

import { useEffect, useRef, useState } from "react";

/** 메인 배너 캐러셀: 5초마다 다음 슬라이드, 점 표시 (마우스를 올리면 멈춤) */
export function Carousel({ count, children }: { count: number; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = (i: number) => {
    const t = track.current;
    if (t) t.scrollTo({ left: i * t.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const onScroll = () => requestAnimationFrame(() => setCurrent(Math.round(t.scrollLeft / t.clientWidth)));
    t.addEventListener("scroll", onScroll);
    return () => t.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setInterval(() => {
      const t = track.current;
      if (!t) return;
      go((Math.round(t.scrollLeft / t.clientWidth) + 1) % count);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, count]);

  return (
    <div className="relative overflow-hidden rounded-[26px] md:rounded-[28px]" data-carousel onPointerEnter={() => setPaused(true)}>
      <div ref={track} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth" data-carousel-track>
        {children}
      </div>
      <div className="absolute bottom-4 right-5 flex gap-1.5" data-carousel-dots>
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1}번째 배너`}
            onClick={() => go(i)}
            className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-white" : "w-1.5 bg-white/50"}`}
          />
        ))}
      </div>
    </div>
  );
}
