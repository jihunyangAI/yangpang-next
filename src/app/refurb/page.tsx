/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Fan } from "@/components/Visual";
import { CartAddButton } from "@/components/client/CartAddButton";
import { CONDITION_DESC, CONDITION_LABEL } from "@/lib/offers";
import { productImage } from "@/lib/catalog";
import { forLink } from "@/lib/visuals";
import { sql } from "@/lib/db";
import { num } from "@/lib/format";

export const metadata = { title: "리퍼마켓 - YangPang" };

const GRADES = ["REFURB_BEST", "REFURB_GOOD", "REFURB_FAIR"] as const;

/** 리퍼마켓: 판매 중인 리퍼 오퍼 최신순 120개 */
export default async function RefurbPage({ searchParams }: PageProps<"/refurb">) {
  const sp = await searchParams;
  const grade = GRADES.find((g) => g === sp.grade) ?? null;
  const [rows, pics] = await Promise.all([
    sql`select vi.id as vi_id, p.id as product_id, i.id as item_id, p.name, concat_ws(' / ', i.option1_value, i.option2_value) as opt,
          vi.item_condition, vi.refurb_note, vi.sale_price, coalesce(w.sale_price, vi.list_price) as new_price, vi.stock, pc.name as category_name,
          (select t.name from category c join category t on t.id = coalesce(
              (select pp.parent_id from category pp where pp.id = c.parent_id), c.parent_id, c.id)
           where c.id = p.category_id) as top_name
        from vendor_item vi join item i on i.id = vi.item_id join product p on p.id = i.product_id
        join category pc on pc.id = p.category_id
        left join vendor_item w on w.item_id = i.id and w.is_winner
        where vi.item_condition <> 'NEW' and vi.status = 'ON_SALE' and vi.stock > 0
          and (${grade}::text is null or vi.item_condition = ${grade})
        order by vi.created_at desc, vi.id desc limit 120`,
    forLink("/refurb", 3),
  ]);
  const cards = rows.map((r) => ({
    vendorItemId: r.vi_id as number,
    productId: r.product_id as number,
    itemId: r.item_id as number,
    name: r.name as string,
    gradeLabel: CONDITION_LABEL[r.item_condition],
    note: r.refurb_note as string | null,
    price: r.sale_price as number,
    newPrice: r.new_price as number,
    stock: r.stock as number,
    imageUrl: productImage(r.product_id, 1, r.category_name),
    subtitle: [r.opt, r.top_name].filter((s) => s != null && String(s).trim() !== "").join(" · "),
    discountRate: r.new_price <= 0 ? 0 : Math.round((100 * (r.new_price - r.sale_price)) / r.new_price),
  }));
  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-1.5 text-sm ${on ? "bg-gray-900 text-white" : "bg-gray-100 hover:bg-gray-200"}`;
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-gradient-to-r from-gray-900 to-gray-700 py-8 text-white lg:py-14">
        <div className="absolute right-[8%] top-1/2 hidden -translate-y-1/2 lg:block"><Fan urls={pics} size="md" /></div>
        <div className="container-page relative">
          <h1 className="text-2xl font-black md:text-3xl">♻️ 리퍼마켓</h1>
          <p className="mt-1 text-sm text-gray-300">반품·파손 상품을 양팡이 검수해 등급별로 싸게 팝니다. 수량이 적어 금방 품절돼요</p>
        </div>
      </section>
      <div className="container-page py-5">
        <nav className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
          <Link href="/refurb" className={chip(grade == null)}>전체</Link>
          {GRADES.map((g) => (
            <Link key={g} href={`/refurb?grade=${g}`} className={chip(grade === g)}>{CONDITION_LABEL[g]}</Link>
          ))}
        </nav>
        <dl className="mb-5 grid gap-2 rounded-lg bg-gray-50 p-3 text-xs text-gray-600 sm:grid-cols-3">
          {GRADES.map((g) => (
            <div key={g}>
              <dt className="inline font-bold">{CONDITION_LABEL[g]}</dt> <dd className="inline">· {CONDITION_DESC[g]}</dd>
            </div>
          ))}
        </dl>
        {cards.length === 0 && <p className="py-16 text-center text-gray-400">지금은 리퍼 상품이 없어요</p>}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 lg:grid-cols-5">
          {cards.map((c) => (
            <li key={c.vendorItemId}>
              <Link href={`/products/${c.productId}?item=${c.itemId}`} className="block">
                <div className="relative overflow-hidden rounded-lg bg-gray-50">
                  <img src={c.imageUrl} alt={c.name} className="aspect-square w-full object-cover" loading="lazy" />
                  <span className="absolute left-2 top-2 rounded bg-gray-900 px-2 py-0.5 text-xs font-bold text-white">{c.gradeLabel}</span>
                  {c.stock <= 2 && <span className="absolute right-2 top-2 rounded bg-sale px-2 py-0.5 text-xs font-bold text-white">{c.stock}개 남음</span>}
                </div>
                <p className="mt-2 line-clamp-2 text-sm">{c.name}</p>
                <p className="text-xs text-gray-400">{c.subtitle}</p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-sm font-bold text-sale">{c.discountRate}%</span>
                  <span className="text-xs text-gray-400">새 상품 <del>{num(c.newPrice)}원</del></span>
                </div>
                <p className="text-base font-extrabold">{num(c.price)}원</p>
                {c.note != null && <p className="mt-1 line-clamp-2 text-xs text-gray-500">{c.note}</p>}
              </Link>
              <div className="mt-2">
                <CartAddButton vendorItemId={c.vendorItemId} className="btn-outline h-9 w-full" />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-xs text-gray-400">· 리퍼 상품은 1회 1개까지 살 수 있고 양팡배송으로 보내 드려요. 등급 설명과 다른 상품이 오면 무료로 반품할 수 있어요.</p>
      </div>
    </main>
  );
}
