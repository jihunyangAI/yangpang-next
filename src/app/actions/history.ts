"use server";

import { requireMe } from "@/lib/auth";
import { runAuthed } from "@/lib/action";
import { flashRedirect, str } from "@/lib/form-action";
import { clearRecent, createFolder, deleteFolder, moveToFolder } from "@/lib/history";

export async function createFolderAction(f: FormData) {
  const me = await requireMe();
  await flashRedirect(() => createFolder(me.id, str(f, "name")), "폴더를 만들었어요", (id) => `/my/wishlist?folder=${id}`, "/my/wishlist");
}

export async function deleteFolderAction(folderId: number) {
  const me = await requireMe();
  await flashRedirect(() => deleteFolder(me.id, folderId), "폴더를 지웠어요 (찜한 상품은 그대로 있어요)", "/my/wishlist");
}

/** 찜 상품을 폴더로 옮기기 (결과는 토스트) */
export async function moveWishAction(productId: number, folderId: number) {
  return runAuthed(
    "/my/wishlist",
    async (me) => {
      await moveToFolder(me.id, productId, folderId === 0 ? null : folderId);
    },
    folderId === 0 ? "폴더에서 뺐어요" : "폴더로 옮겼어요",
  );
}

export async function clearRecentAction() {
  const me = await requireMe();
  await flashRedirect(() => clearRecent(me.id), null, "/my/recent");
}
