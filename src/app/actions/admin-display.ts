"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { flashRedirect, int, optInt, optStr, str } from "@/lib/form-action";
import {
  addExhibitionProducts,
  createBanner,
  createExhibition,
  deleteBanner,
  moveBanner,
  moveHomeSection,
  removeExhibitionProduct,
  saveHomeSections,
  toggleBanner,
  toggleExhibition,
} from "@/lib/admin/display";

/** 관리자 전시 관리 (홈 구성·배너·기획전) — Java AdminHomeController / AdminBannerController / AdminExhibitionController */

// ---- 홈 화면 구성
export async function saveHomeAction(f: FormData) {
  await requireAdmin();
  const params = new Map<string, string>();
  for (const [k, v] of f.entries()) if (typeof v === "string") params.set(k, v);
  await flashRedirect(() => saveHomeSections(params), "홈 화면 구성을 저장했어요", "/admin/home");
}

export async function moveHomeAction(kind: string, dir: "up" | "down") {
  await requireAdmin();
  await moveHomeSection(kind, dir);
  redirect("/admin/home");
}

// ---- 배너
export async function createBannerAction(f: FormData) {
  await requireAdmin();
  await flashRedirect(
    () =>
      createBanner({
        title: str(f, "title"),
        subtitle: optStr(f, "subtitle"),
        caption: optStr(f, "caption"),
        linkUrl: str(f, "linkUrl"),
        theme: str(f, "theme"),
        sortOrder: int(f, "sortOrder", 10),
        startsOn: optStr(f, "startsOn"),
        endsOn: optStr(f, "endsOn"),
      }),
    "배너를 추가했어요",
    "/admin/banners",
  );
}

export async function toggleBannerAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => toggleBanner(id), null, "/admin/banners");
}

export async function moveBannerAction(id: number, f: FormData) {
  await requireAdmin();
  await moveBanner(id, int(f, "sortOrder", 0));
  redirect("/admin/banners");
}

export async function deleteBannerAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => deleteBanner(id), "배너를 삭제했어요", "/admin/banners");
}

// ---- 기획전
export async function createExhibitionAction(f: FormData) {
  await requireAdmin();
  await flashRedirect(
    () =>
      createExhibition({
        slug: str(f, "slug"),
        title: str(f, "title"),
        subtitle: optStr(f, "subtitle"),
        theme: str(f, "theme"),
        couponId: optInt(f, "couponId"),
        startsOn: str(f, "startsOn"),
        endsOn: str(f, "endsOn"),
        sortOrder: int(f, "sortOrder", 10),
      }),
    "기획전을 만들었어요. 상품을 추가해 주세요",
    (id) => `/admin/exhibitions/${id}`,
  );
}

export async function addExhibitionProductsAction(id: number, f: FormData) {
  await requireAdmin();
  await flashRedirect(
    () => addExhibitionProducts(id, str(f, "section"), str(f, "productIds")),
    (r) => `${r.added}개 추가했어요` + (r.added < r.requested ? ` (없거나 이미 있는 ${r.requested - r.added}개 제외)` : ""),
    `/admin/exhibitions/${id}`,
  );
}

export async function removeExhibitionProductAction(id: number, productId: number) {
  await requireAdmin();
  await flashRedirect(() => removeExhibitionProduct(id, productId), "상품을 뺐어요", `/admin/exhibitions/${id}`);
}

export async function toggleExhibitionAction(id: number) {
  await requireAdmin();
  await flashRedirect(() => toggleExhibition(id), "노출 상태를 바꿨어요", "/admin/exhibitions");
}
