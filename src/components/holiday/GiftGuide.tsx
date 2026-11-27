import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { Tabs } from "@/components/client/Tabs";
import type { giftGuide } from "@/lib/holiday";

type Guide = Awaited<ReturnType<typeof giftGuide>>;

/** 홀리데이 선물 가이드: 받는 사람별 탭 (홈 섹션·/holiday 화면 공통) */
export function GiftGuide({ guide, adult, cols = 5, more = true, initial = 0 }: { guide: Guide; adult: boolean; cols?: 5 | 6; more?: boolean; initial?: number }) {
  return (
    <Tabs
      initial={initial}
      labels={guide.map((g) => g.label)}
      panels={guide.map((g) => (
        <div key={g.key}>
          <p className="mb-4 text-sm text-gray-500">{g.note} · 판매량순</p>
          <div className={`grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 md:grid-cols-4 md:gap-x-5 ${cols === 6 ? "lg:grid-cols-6" : "lg:grid-cols-5"} ${more ? "max-sm:[&>*:nth-child(n+5)]:hidden" : ""}`}>
            {g.cards.map((c) => (
              <ProductCard key={c.productId} card={c} adultVerified={adult} />
            ))}
          </div>
          {g.cards.length === 0 && <p className="card p-8 text-center text-sm text-gray-500">조건에 맞는 상품이 없어요</p>}
          {more && (
            <div className="mt-6 text-center">
              <Link href={`/holiday?tab=${g.key}`} className="btn-outline px-8">{g.label} 선물 더 보기</Link>
            </div>
          )}
        </div>
      ))}
    />
  );
}
