/**
 * 색 분포 (Java ColorHistogram). 서버(색으로 찾기·비교)와 브라우저(올린 사진 계산)가 같이 쓴다.
 * 무채색 4칸 + 색상 12 × 채도 2 × 밝기 2 = 52칸.
 */
export const GRAY_BINS = 4;
export const HUE_BINS = 12;
export const BINS = GRAY_BINS + HUE_BINS * 4;
export const SIZE = 64;
const WHITE_WEIGHT = 0.3;
export const WHITE_BIN = 3;
const NEIGHBOR_WEIGHT = 0.5;

/** java.awt.Color.RGBtoHSB */
export function rgbToHsb(r: number, g: number, b: number): [number, number, number] {
  const cmax = Math.max(r, g, b), cmin = Math.min(r, g, b);
  const v = cmax / 255;
  const s = cmax !== 0 ? (cmax - cmin) / cmax : 0;
  let h = 0;
  if (s !== 0) {
    const rc = (cmax - r) / (cmax - cmin), gc = (cmax - g) / (cmax - cmin), bc = (cmax - b) / (cmax - cmin);
    h = r === cmax ? bc - gc : g === cmax ? 2 + rc - bc : 4 + gc - rc;
    h /= 6;
    if (h < 0) h += 1;
  }
  return [Math.fround(h), Math.fround(s), Math.fround(v)];
}

/** java.awt.Color.HSBtoRGB */
export function hsbToRgb(hue: number, sat: number, bri: number): [number, number, number] {
  if (sat === 0) {
    const v = Math.trunc(bri * 255 + 0.5);
    return [v, v, v];
  }
  const h = (hue - Math.floor(hue)) * 6;
  const f = h - Math.floor(h);
  const p = bri * (1 - sat), q = bri * (1 - sat * f), t = bri * (1 - sat * (1 - f));
  const c = (x: number) => Math.trunc(x * 255 + 0.5);
  switch (Math.trunc(h)) {
    case 0: return [c(bri), c(t), c(p)];
    case 1: return [c(q), c(bri), c(p)];
    case 2: return [c(p), c(bri), c(t)];
    case 3: return [c(p), c(q), c(bri)];
    case 4: return [c(t), c(p), c(bri)];
    default: return [c(bri), c(p), c(q)];
  }
}

export function bin(r: number, g: number, b: number): number {
  const [h, s, v] = rgbToHsb(r, g, b);
  if (s < 0.15 || v < 0.12) return v < 0.25 ? 0 : v < 0.5 ? 1 : v < 0.85 ? 2 : WHITE_BIN;
  const hb = Math.min(HUE_BINS - 1, Math.trunc(h * HUE_BINS));
  return GRAY_BINS + hb * 4 + (s < 0.5 ? 0 : 1) * 2 + (v < 0.5 ? 0 : 1);
}

/** 64×64 RGBA 픽셀 → 사진용 분포 (가장자리에 많은 바탕색은 0.1배로) — ofPhoto */
export function ofPhotoPixels(rgba: ArrayLike<number>): number[] {
  const h = new Array<number>(BINS).fill(0);
  const border = new Array<number>(BINS).fill(0);
  const edge = SIZE / 8;
  let count = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const o = (y * SIZE + x) * 4;
      const k = bin(rgba[o], rgba[o + 1], rgba[o + 2]);
      h[k]++;
      if (x >= edge && x < SIZE - edge && y >= edge && y < SIZE - edge) continue;
      border[k]++;
      count++;
    }
  }
  for (let i = 0; i < BINS; i++) h[i] /= SIZE * SIZE;
  return downWeightBorder(h, border, count);
}

function downWeightBorder(h: number[], border: number[], count: number): number[] {
  let sum = 0;
  for (let i = 0; i < BINS; i++) {
    if (border[i] / count > 0.3) h[i] *= 0.1;
    sum += h[i];
  }
  return h.map((x) => x / sum);
}

/** 한 가지 색으로 칠한 가짜 사진 (흰 바탕 가운데 둥근 사각형)의 사진용 분포 — ofPhoto(swatch(color)) */
export function swatchHistogram([r, g, b]: [number, number, number]): number[] {
  const px = new Uint8ClampedArray(SIZE * SIZE * 4);
  const [x0, y0, w, hgt, rad] = [12, 10, 40, 44, 5];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      let inside = cx >= x0 && cx <= x0 + w && cy >= y0 && cy <= y0 + hgt;
      if (inside) {
        const dx = cx < x0 + rad ? x0 + rad - cx : cx > x0 + w - rad ? cx - (x0 + w - rad) : 0;
        const dy = cy < y0 + rad ? y0 + rad - cy : cy > y0 + hgt - rad ? cy - (y0 + hgt - rad) : 0;
        inside = dx * dx + dy * dy <= rad * rad;
      }
      const o = (y * SIZE + x) * 4;
      const c = inside ? [r, g, b] : [245, 245, 243];
      px[o] = c[0];
      px[o + 1] = c[1];
      px[o + 2] = c[2];
      px[o + 3] = 255;
    }
  }
  return ofPhotoPixels(px);
}

/** 히스토그램 교집합 (흰색 칸은 덜 세고, 이웃 색상 칸은 절반만큼 같은 색으로) → 0~1 */
export function similarity(query: number[], product: number[]): number {
  let sum = 0, total = 0;
  for (let i = 0; i < BINS; i++) {
    const w = i === WHITE_BIN ? WHITE_WEIGHT : 1;
    let p = product[i] ?? 0;
    if (i >= GRAY_BINS) {
      const k = i - GRAY_BINS, hue = Math.trunc(k / 4), rest = k % 4;
      const mod = (n: number) => ((n % HUE_BINS) + HUE_BINS) % HUE_BINS;
      p += NEIGHBOR_WEIGHT * ((product[GRAY_BINS + mod(hue - 1) * 4 + rest] ?? 0) + (product[GRAY_BINS + mod(hue + 1) * 4 + rest] ?? 0));
    }
    sum += w * Math.min(query[i], p);
    total += w * query[i];
  }
  return total === 0 ? 0 : sum / total;
}

/** 칸의 대표 색 (화면 표시용) */
export function binColor(k: number): [number, number, number] {
  if (k < GRAY_BINS) {
    const v = [30, 95, 160, 240][k];
    return [v, v, v];
  }
  const i = k - GRAY_BINS;
  const hb = Math.trunc(i / 4), sb = Math.trunc((i % 4) / 2), vb = i % 2;
  return hsbToRgb(Math.fround((hb + 0.5) / HUE_BINS), sb === 0 ? 0.35 : 0.75, vb === 0 ? 0.35 : 0.8);
}

/** 비율이 큰 칸 n개 (minShare 이상) */
export function topBins(h: number[], n: number, minShare: number): number[] {
  return h.map((x, i) => [x, i] as const).filter(([x]) => x >= minShare).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map(([, i]) => i);
}

/** 주소에 싣는 형태: 칸마다 천분율 정수를 '.'으로 잇는다 */
export function encodeHistogram(h: number[]): string {
  return h.map((x) => Math.round(x * 1000)).join(".");
}

export function decodeHistogram(s: string | null | undefined): number[] | null {
  if (!s) return null;
  const parts = s.split(".");
  if (parts.length !== BINS) return null;
  const h = parts.map((p) => (/^\d{1,4}$/.test(p) ? Number(p) : NaN));
  if (h.some((x) => !Number.isFinite(x) || x > 1000)) return null;
  const sum = h.reduce((a, b) => a + b, 0);
  return sum <= 0 ? null : h.map((x) => x / sum);
}
