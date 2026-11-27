"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { encodeHistogram, ofPhotoPixels, SIZE } from "@/lib/color-histogram";
import { useToast } from "./Toast";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 6000;

/**
 * 사진 올리기 (이미지 검색). 사진은 브라우저 안에서 64×64로 줄여 색 분포만 계산하고, 사진 자체는 서버로 보내지 않는다.
 * (Java는 서버 메모리에서 계산하고 저장하지 않았다 — 결과는 같고, 사진이 아예 밖으로 나가지 않는다)
 */
export function ImageUpload() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = (e.currentTarget.elements.namedItem("photo") as HTMLInputElement).files?.[0];
    if (!file) return toast("사진을 골라 주세요");
    if (file.size > MAX_BYTES) return toast("사진은 5MB까지 올릴 수 있어요");
    if (!["image/png", "image/jpeg", "image/gif", "image/bmp"].includes(file.type)) return toast("PNG·JPG·GIF 사진만 올릴 수 있어요");
    setBusy(true);
    try {
      const bmp = await createImageBitmap(file).catch(() => null);
      if (!bmp) return toast("이미지를 읽을 수 없어요");
      if (bmp.width > MAX_PIXELS || bmp.height > MAX_PIXELS) return toast("사진이 너무 커요 (가로·세로 6000px까지)");
      const canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff"; // 투명 픽셀은 흰 바탕으로 본다
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.imageSmoothingQuality = "medium";
      ctx.drawImage(bmp, 0, 0, SIZE, SIZE);
      const h = ofPhotoPixels(ctx.getImageData(0, 0, SIZE, SIZE).data);
      router.push(`/search/image?uploaded=1&h=${encodeHistogram(h)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-3xl bg-white p-5">
      <p className="font-bold">사진 올리기</p>
      <p className="mt-1 text-xs text-gray-500">PNG·JPG·GIF, 5MB까지</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input type="file" name="photo" accept="image/png,image/jpeg,image/gif" required className="min-w-0 flex-1 text-sm" aria-label="찾을 사진" />
        <button className="btn-primary h-10 px-5" disabled={busy}>찾기</button>
      </div>
    </form>
  );
}
