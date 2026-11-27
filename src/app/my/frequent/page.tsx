import { requireMe } from "@/lib/auth";
import { cardsByIds } from "@/lib/catalog";
import { frequent } from "@/lib/history";
import { WishlistView } from "@/components/WishlistView";

export const metadata = { title: "찜·최근 본·자주 산 상품 - YangPang" };

export default async function FrequentPage() {
  const me = await requireMe();
  const list = await frequent(me.id, 30);
  const byId = new Map((await cardsByIds(list.map((f) => f.productId))).map((c) => [c.productId, c]));
  const items = list.filter((f) => byId.has(f.productId)).map((f) => ({ card: byId.get(f.productId)!, times: f.times, lastVendorItemId: f.lastVendorItemId }));
  return <WishlistView mode="frequent" adultVerified={me.adultVerified} items={items} />;
}
