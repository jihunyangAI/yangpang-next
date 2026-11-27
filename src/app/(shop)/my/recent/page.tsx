import { requireMe } from "@/lib/auth";
import { cardsByIds } from "@/lib/catalog";
import { recentIds } from "@/lib/history";
import { WishlistView } from "@/components/WishlistView";

export const metadata = { title: "찜·최근 본·자주 산 상품 - YangPang" };

export default async function RecentPage() {
  const me = await requireMe();
  return <WishlistView mode="recent" adultVerified={me.adultVerified} cards={await cardsByIds(await recentIds(me.id, 50))} />;
}
