import "server-only";
import { sql } from "./db";
import { colorOf, hex } from "./colors";

/** 가짜 상품 이미지 그림 (Java ProductImageSpecs.svg) — 사진이 없는 카테고리용 */
export const PALETTE: [string, string][] = [
  ["#E8F4F1", "#0E7C6B"], ["#FFF1E8", "#C2531B"], ["#EEF0FF", "#4A50C8"], ["#FDF0F5", "#B23A6E"],
  ["#F1F6E6", "#5B7A1E"], ["#EAF4FB", "#1F6B9A"], ["#FFF8E1", "#A3730B"], ["#F3EEFA", "#7445A8"],
];

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** 공백 기준으로 한 줄 최대 글자 수에 맞춰 나눈다 */
export function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line.length > 0 && line.length + 1 + word.length > maxChars) {
      lines.push(line);
      line = "";
    }
    if (line.length > 0) line += " ";
    line += word;
  }
  if (line.length > 0) lines.push(line);
  return lines.slice(0, maxLines);
}

type Spec = { name: string; index: number; bg: string; fg: string; swatchName: string | null; swatch: [number, number, number] | null };

export async function productSpec(productId: number, index: number): Promise<Spec> {
  const [bg, fg] = PALETTE[(productId * 7 + index) % PALETTE.length];
  const rows = await sql`
    select p.name, p.option1_name,
      (select string_agg(x.v, '|' order by x.o) from (select i.option1_value as v, min(i.sort_order * 100000 + i.id) as o
        from item i where i.product_id = p.id and i.option1_value is not null group by i.option1_value) x) as colors
    from product p where p.id = ${productId}`;
  if (rows.length === 0) return { name: "상품 이미지", index, bg, fg, swatchName: null, swatch: null };
  const r = rows[0];
  let swatchName: string | null = null;
  if (r.option1_name === "색상" && r.colors) {
    const options: string[] = r.colors.split("|");
    const candidate = options[(((index - 1) % options.length) + options.length) % options.length];
    if (colorOf(candidate)) swatchName = candidate;
  }
  return { name: r.name, index, bg, fg, swatchName, swatch: swatchName ? colorOf(swatchName) : null };
}

export function productSvg(s: Spec): string {
  const lines = wrap(s.name, 9, 3);
  const sw = s.swatch != null;
  const startY = sw ? 268 - (lines.length - 1) * 22 : 250 - (lines.length - 1) * 22;
  const text = lines
    .map((l, i) => `<text x="200" y="${startY + i * 44}" text-anchor="middle" font-size="32" font-weight="700" fill="${s.fg}">${esc(l)}</text>`)
    .join("");
  const light = s.swatch && s.swatch[0] + s.swatch[1] + s.swatch[2] > 660;
  const figure = sw
    ? `
  <rect x="110" y="34" width="180" height="160" rx="30" fill="${hex(s.swatch!)}"${light ? ' stroke="#cfcfcf" stroke-width="3"' : ""}/>
  <rect x="130" y="52" width="64" height="14" rx="7" fill="#fff" opacity="0.35"/>`
    : `
  <circle cx="200" cy="120" r="46" fill="${s.fg}" opacity="0.15"/>
  <rect x="176" y="96" width="48" height="48" rx="12" fill="${s.fg}" opacity="0.55"/>`;
  const footer = sw ? "YANGPANG DEMO · " + esc(s.swatchName!) : "YANGPANG DEMO · " + s.index;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400" font-family="'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif">
  <rect width="400" height="400" fill="${s.bg}"/>${figure}
  ${text}
  <text x="200" y="372" text-anchor="middle" font-size="16" fill="${s.fg}" opacity="0.6">${footer}</text>
</svg>`;
}

export function reviewPhotoSvg(reviewId: number, index: number): string {
  const [c0, c1] = PALETTE[(reviewId * 3 + index) % PALETTE.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300" font-family="'Malgun Gothic',sans-serif">
  <rect width="300" height="300" fill="${c0}"/>
  <rect x="70" y="80" width="160" height="120" rx="16" fill="${c1}" opacity="0.35"/>
  <circle cx="120" cy="125" r="14" fill="#fff" opacity="0.8"/>
  <path d="M80 190 L130 145 L165 175 L190 155 L220 190 Z" fill="#fff" opacity="0.8"/>
  <text x="150" y="250" text-anchor="middle" font-size="16" fill="${c1}">리뷰 사진 ${index} (가짜)</text>
</svg>`;
}

export function deliveryPhotoSvg(orderItemId: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" font-family="'Malgun Gothic',sans-serif">
  <rect width="400" height="300" fill="#e7e2d9"/>
  <rect x="120" y="30" width="160" height="240" rx="4" fill="#8a6a4f"/>
  <circle cx="255" cy="150" r="6" fill="#d9c27a"/>
  <rect x="0" y="250" width="400" height="50" fill="#bdb4a6"/>
  <rect x="150" y="190" width="100" height="70" fill="#c89b62" stroke="#9b7444" stroke-width="3"/>
  <rect x="150" y="215" width="100" height="10" fill="#e8d3a9"/>
  <text x="200" y="20" text-anchor="middle" font-size="13" fill="#555">배송 완료 사진 (가짜) · 주문상품 #${orderItemId}</text>
</svg>`;
}
