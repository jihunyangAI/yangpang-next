import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { Fan } from "@/components/Visual";
import { Countdown } from "@/components/client/Countdown";
import { CouponCard } from "@/components/client/ProductClient";
import { layoutData } from "@/lib/layout-data";
import { themeGradient, toExhibition } from "@/lib/display";
import { cardsByIds } from "@/lib/catalog";
import { benefitText, isIssuable, specOf } from "@/lib/coupons";
import { exhibitionPhotos } from "@/lib/visuals";
import { fmtDate } from "@/lib/kst";
import { now } from "@/lib/clock";
import { sql } from "@/lib/db";

async function findLive(slug: string) {
  const t = await now();
  const r = (await sql`select * from exhibition where slug = ${slug}`)[0];
  if (!r) return null;
  const e = toExhibition(r);
  return e.active && e.startsAt <= t && t < e.endsAt ? { e, t } : null;
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]">) {
  const f = await findLive(decodeURIComponent((await params).slug));
  return { title: `${f ? f.e.title : "기획전"} - YangPang` };
}

/** 기획전 상세: 구역별 상품 + 전용 쿠폰 */
export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const found = await findLive(decodeURIComponent((await params).slug));
  if (!found) notFound();
  const { e, t } = found;
  const { me } = await layoutData();
  // 구역 이름 → 상품 번호 (구역은 처음 추가된 순서)
  const rows = await sql`select section, product_id from exhibition_product where exhibition_id = ${e.id}
    order by min(sort_order) over (partition by section), sort_order`;
  const bySection = new Map<string, number[]>();
  for (const r of rows) {
    if (!bySection.has(r.section)) bySection.set(r.section, []);
    bySection.get(r.section)!.push(r.product_id);
  }
  const sections = (await Promise.all([...bySection].map(async ([title, ids]) => ({ title, cards: await cardsByIds(ids) })))).filter((s) => s.cards.length > 0);

  let coupon = null;
  if (e.couponId != null) {
    const c = (await sql`select * from coupon where id = ${e.couponId}`)[0];
    if (c && isIssuable(c as never, t)) {
      const owned = me ? (await sql`select 1 from member_coupon where member_id = ${me.id} and coupon_id = ${c.id} limit 1`).length > 0 : false;
      coupon = {
        id: c.id as number,
        name: c.name as string,
        kind: c.coupon_type as string,
        benefit: benefitText(specOf(c)),
        minOrderAmount: c.min_order_amount as number,
        validDays: c.valid_days as number,
        remaining: c.total_quantity == null ? null : (c.total_quantity as number) - (c.issued_count as number),
        owned,
      };
    }
  }
  const adult = me?.adultVerified ?? false;
  const pics = await exhibitionPhotos(e.id, 3);
  return (
    <main className="flex-1">
      <section className={`relative overflow-hidden bg-gradient-to-r py-10 text-white md:py-14 ${themeGradient(e.theme)}`}>
        <div className="absolute right-[8%] top-1/2 hidden -translate-y-1/2 lg:block"><Fan urls={pics} size="lg" /></div>
        <div className="container-page relative">
          <p className="text-xs font-semibold opacity-80">
            <Link href="/events" className="hover:underline">기획전</Link> › <span>{fmtDate(e.startsAt)} ~ {fmtDate(e.endsAt)}</span>
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-5xl">{e.title}</h1>
          <p className="mt-2 opacity-90">{e.subtitle}</p>
          <p className="mt-4 inline-block rounded-lg bg-white/15 px-4 py-1.5 ring-1 ring-white/25 text-sm font-bold">
            종료까지 <Countdown millis={Math.max(0, e.endsAt.getTime() - t.getTime())} />
          </p>
        </div>
      </section>

      <div className="container-page py-6">
        {coupon && (
          <div className="mb-6 max-w-md">
            <p className="mb-2 text-sm font-bold">이 기획전 전용 쿠폰</p>
            <CouponCard c={coupon} />
          </div>
        )}

        {/* 구역 바로가기 */}
        {sections.length > 1 && (
          <nav className="no-scrollbar sticky top-0 z-10 -mx-4 mb-4 flex gap-2 overflow-x-auto bg-white px-4 py-2">
            {sections.map((s, i) => (
              <a key={i} href={`#section-${i}`} className="shrink-0 rounded-full bg-gray-100 px-4 py-1.5 text-sm hover:bg-gray-200">{s.title}</a>
            ))}
          </nav>
        )}

        {sections.map((s, i) => (
          <section key={i} id={`section-${i}`} className="scroll-mt-16 pb-10">
            <h2 className="mb-3 section-title">{s.title}</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {s.cards.map((c) => <ProductCard key={c.productId} card={c} adultVerified={adult} />)}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
