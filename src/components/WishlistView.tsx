/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ProductCard as Card } from "@/lib/catalog";
import type { Folder } from "@/lib/history";
import { num } from "@/lib/format";
import { MyNav } from "./MyNav";
import { ProductCard } from "./ProductCard";
import { FolderSelect } from "./client/MyClient";
import { ReorderButton } from "./client/ReorderButton";
import { clearRecentAction, createFolderAction, deleteFolderAction } from "@/app/actions/history";
import { EmptyState } from "@/components/EmptyState";

type Props = {
  mode: "wishlist" | "recent" | "frequent";
  adultVerified: boolean;
  cards?: Card[];
  folders?: Folder[];
  folderOf?: Map<number, number>;
  folder?: number | null;
  items?: { card: Card; times: number; lastVendorItemId: number }[];
};

const TABS = [
  ["wishlist", "/my/wishlist", "찜한 상품"],
  ["recent", "/my/recent", "최근 본 상품"],
  ["frequent", "/my/frequent", "자주 산 상품"],
] as const;

/** 찜·최근 본·자주 산 상품 (기획서 MY-05) */
export function WishlistView({ mode, adultVerified, cards = [], folders = [], folderOf, folder = null, items = [] }: Props) {
  const chip = (on: boolean) => `shrink-0 rounded-full px-3 py-1.5 ${on ? "bg-gray-900 text-white" : "bg-gray-100 hover:bg-gray-200"}`;
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="wishlist" />
        <section className="min-w-0 flex-1 text-sm">
          <div className="mb-4 flex border-b border-gray-200">
            {TABS.map(([k, href, label]) => (
              <Link key={k} href={href} className={`px-4 py-2 ${mode === k ? "border-b-2 border-gray-900 font-bold" : "text-gray-500"}`}>{label}</Link>
            ))}
          </div>

          {mode === "wishlist" && (
            <div className="mb-4">
              <nav className="no-scrollbar flex items-center gap-2 overflow-x-auto">
                <Link href="/my/wishlist" className={chip(folder == null)}>전체</Link>
                <Link href="/my/wishlist?folder=0" className={chip(folder === 0)}>폴더 없음</Link>
                {folders.map((f) => (
                  <Link key={f.id} href={`/my/wishlist?folder=${f.id}`} className={chip(folder === f.id)}>{f.name + " " + f.count}</Link>
                ))}
                <details className="relative shrink-0">
                  <summary className="cursor-pointer list-none rounded-full border border-dashed border-gray-300 px-3 py-1.5 text-gray-500">+ 폴더</summary>
                  <form action={createFolderAction} className="absolute left-0 z-10 mt-1 flex gap-1 rounded-lg border border-gray-200 bg-white p-2 shadow">
                    <input name="name" required maxLength={30} placeholder="예: 캠핑 준비" className="input h-8 w-36" />
                    <button className="btn-primary h-8 px-3">만들기</button>
                  </form>
                </details>
              </nav>
              {folder != null && folder !== 0 && (
                <form action={deleteFolderAction.bind(null, folder)} className="mt-2 text-right">
                  <button className="text-xs text-gray-500 underline">이 폴더 지우기</button>
                </form>
              )}
            </div>
          )}

          {mode === "recent" && cards.length > 0 && (
            <form action={clearRecentAction} className="mb-3 text-right">
              <button className="text-xs text-gray-500 hover:underline">전체 삭제</button>
            </form>
          )}

          {mode !== "frequent" && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
              {cards.map((card) => (
                <div key={card.productId}>
                  <ProductCard card={card} adultVerified={adultVerified} />
                  {mode === "wishlist" && folders.length > 0 && (
                    <FolderSelect productId={card.productId} folders={folders} current={folderOf?.get(card.productId) ?? null} />
                  )}
                </div>
              ))}
            </div>
          )}
          {mode !== "frequent" && cards.length === 0 && (
            <EmptyState icon={mode === "wishlist" ? "heart" : "search"} action={{ href: "/", label: "상품 둘러보기" }}>
              {mode === "wishlist" ? "찜한 상품이 없어요. 상품 상세의 ♡를 눌러 보세요" : "최근 본 상품이 없어요"}
            </EmptyState>
          )}

          {mode === "frequent" && (
            <ul className="space-y-2">
              {items.map((f) => (
                <li key={f.card.productId} className="flex items-center gap-3 card p-3">
                  <Link href={`/products/${f.card.productId}`} className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-gray-100">
                    <img src={f.card.imageUrl} alt="" className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${f.card.productId}`} className="line-clamp-1 hover:underline">{f.card.name}</Link>
                    <p className="text-xs text-gray-500">{num(f.card.salePrice)}원 · {f.times}번 구매</p>
                  </div>
                  <ReorderButton vendorItemId={f.lastVendorItemId} soldOut={f.card.soldOut} />
                </li>
              ))}
            </ul>
          )}
          {mode === "frequent" && items.length === 0 && (
            <EmptyState action={{ href: "/", label: "상품 둘러보기" }}>아직 구매한 상품이 없어요</EmptyState>
          )}
        </section>
      </div>
    </main>
  );
}
