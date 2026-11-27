import "server-only";
import { sql } from "./db";
import { BusinessError } from "./flash";

/** 찜 · 최근 본 상품 · 자주 산 상품 (Java ShoppingHistoryService) */
export const MAX_FOLDERS = 20;

/** folderId null이면 전체, 0이면 폴더 없는 찜만 */
export async function wishlistIds(memberId: number, folderId: number | null): Promise<number[]> {
  const rows =
    folderId == null
      ? await sql`select product_id from wishlist where member_id = ${memberId} order by created_at desc`
      : folderId === 0
        ? await sql`select product_id from wishlist where member_id = ${memberId} and folder_id is null order by created_at desc`
        : await sql`select product_id from wishlist where member_id = ${memberId} and folder_id = ${folderId} order by created_at desc`;
  return rows.map((r) => r.product_id as number);
}

export type Folder = { id: number; name: string; count: number };

export async function wishFolders(memberId: number): Promise<Folder[]> {
  const rows = await sql`select f.id, f.name, count(w.product_id)::int count from wishlist_folder f
    left join wishlist w on w.folder_id = f.id where f.member_id = ${memberId} group by f.id, f.name order by f.id`;
  return rows.map((r) => ({ id: r.id, name: r.name, count: r.count }));
}

export async function folderOf(memberId: number): Promise<Map<number, number>> {
  const rows = await sql`select product_id, folder_id from wishlist where member_id = ${memberId} and folder_id is not null`;
  return new Map(rows.map((r) => [r.product_id as number, r.folder_id as number]));
}

export async function createFolder(memberId: number, name: string): Promise<number> {
  const n = (name ?? "").trim();
  if (n.length === 0 || n.length > 30) throw new BusinessError("폴더 이름은 1~30자예요");
  const [{ c }] = await sql`select count(*)::int c from wishlist_folder where member_id = ${memberId}`;
  if (c >= MAX_FOLDERS) throw new BusinessError(`폴더는 ${MAX_FOLDERS}개까지 만들 수 있어요`);
  try {
    const [r] = await sql`insert into wishlist_folder(member_id, name) values (${memberId}, ${n}) returning id`;
    return r.id;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new BusinessError("같은 이름의 폴더가 있어요");
    throw e;
  }
}

export async function deleteFolder(memberId: number, folderId: number) {
  await sql`delete from wishlist_folder where id = ${folderId} and member_id = ${memberId}`;
}

export async function moveToFolder(memberId: number, productId: number, folderId: number | null) {
  if (folderId != null) {
    const mine = await sql`select 1 from wishlist_folder where id = ${folderId} and member_id = ${memberId}`;
    if (mine.length === 0) throw new BusinessError("폴더를 찾을 수 없어요");
  }
  const r = await sql`update wishlist set folder_id = ${folderId} where member_id = ${memberId} and product_id = ${productId}`;
  if (r.count === 0) throw new BusinessError("찜한 상품이 아니에요");
}

export async function recentIds(memberId: number, limit: number): Promise<number[]> {
  const rows = await sql`select product_id from recent_view where member_id = ${memberId} order by viewed_at desc limit ${limit}`;
  return rows.map((r) => r.product_id as number);
}

export async function clearRecent(memberId: number) {
  await sql`delete from recent_view where member_id = ${memberId}`;
}

export type Frequent = { productId: number; times: number; lastVendorItemId: number };

/** 결제한 주문(취소·결제실패 제외)에서 자주 산 상품 */
export async function frequent(memberId: number, limit: number): Promise<Frequent[]> {
  const rows = await sql`
    select oi.product_id, count(distinct o.id)::int times,
           (array_agg(oi.vendor_item_id order by o.ordered_at desc))[1] last_vi
    from order_item oi join orders o on o.id = oi.order_id
    where o.member_id = ${memberId} and oi.status not in ('CANCELED', 'PAYMENT_FAILED', 'PENDING_PAYMENT')
    group by oi.product_id
    order by times desc, max(o.ordered_at) desc
    limit ${limit}`;
  return rows.map((r) => ({ productId: r.product_id, times: r.times, lastVendorItemId: r.last_vi }));
}
