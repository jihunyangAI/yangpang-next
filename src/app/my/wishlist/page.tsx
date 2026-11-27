import { requireMe } from "@/lib/auth";
import { cardsByIds } from "@/lib/catalog";
import { folderOf, wishFolders, wishlistIds } from "@/lib/history";
import { WishlistView } from "@/components/WishlistView";

export const metadata = { title: "찜·최근 본·자주 산 상품 - YangPang" };

export default async function WishlistPage({ searchParams }: PageProps<"/my/wishlist">) {
  const me = await requireMe();
  const sp = await searchParams;
  const n = Number(sp.folder);
  const folder = typeof sp.folder === "string" && sp.folder !== "" && Number.isFinite(n) ? n : null;
  const [ids, folders, fo] = await Promise.all([wishlistIds(me.id, folder), wishFolders(me.id), folderOf(me.id)]);
  return <WishlistView mode="wishlist" adultVerified={me.adultVerified} cards={await cardsByIds(ids)} folders={folders} folderOf={fo} folder={folder} />;
}
