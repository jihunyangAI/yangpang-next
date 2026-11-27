"use client";

import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { Slot } from "@/lib/listing";

/** 모바일 무한 스크롤: 화면에 보이면 다음 페이지 상품을 불러와 이어 붙인다 (PC는 페이지 번호) */
export function LoadMore({ nextUrl, adultVerified }: { nextUrl: string; adultVerified: boolean }) {
  const [pages, setPages] = useState<{ slots: Slot[] }[]>([]);
  const [next, setNext] = useState<string | null>(nextUrl);
  const box = useRef<HTMLDivElement>(null);
  const loading = useRef(false);

  useEffect(() => {
    setPages([]);
    setNext(nextUrl);
  }, [nextUrl]);

  useEffect(() => {
    const el = box.current;
    if (!el || !next) return;
    const io = new IntersectionObserver(async (entries) => {
      if (!entries[0].isIntersecting || loading.current || !next) return;
      loading.current = true;
      try {
        const res = await fetch("/api/listing-items?url=" + encodeURIComponent(next));
        if (res.ok) {
          const data: { slots: Slot[]; next: string | null } = await res.json();
          setPages((p) => [...p, { slots: data.slots }]);
          setNext(data.next);
        } else setNext(null);
      } finally {
        loading.current = false;
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [next]);

  return (
    <>
      {pages.flatMap((p, pi) =>
        p.slots.map((s, i) => (
          <div key={`m${pi}-${i}`} className="md:hidden">
            <ProductCard card={s.card} href={s.href} ad={s.ad} adultVerified={adultVerified} />
          </div>
        )),
      )}
      {next && (
        <div ref={box} className="col-span-full py-6 text-center text-sm text-gray-400 md:hidden">
          불러오는 중...
        </div>
      )}
    </>
  );
}
