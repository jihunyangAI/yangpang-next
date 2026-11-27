/** 색상 옵션 이름 → 실제 색 (Java ColorNames) */
export const COLORS: Record<string, [number, number, number]> = {
  블랙: [0x23, 0x23, 0x26],
  화이트: [0xf7, 0xf7, 0xf5],
  그레이: [0x8c, 0x90, 0x96],
  네이비: [0x1f, 0x2f, 0x5e],
  베이지: [0xd8, 0xc0, 0x9a],
  핑크: [0xee, 0x86, 0xae],
  그린: [0x4a, 0x9a, 0x3a],
  레드: [0xd3, 0x2f, 0x2f],
  블루: [0x2f, 0x6f, 0xd8],
  옐로우: [0xf2, 0xc9, 0x2e],
  브라운: [0x7a, 0x4e, 0x2d],
  퍼플: [0x7e, 0x4f, 0xb8],
  오렌지: [0xf0, 0x7d, 0x24],
};

export function colorOf(name: string | null | undefined): [number, number, number] | null {
  if (!name) return null;
  return COLORS[name.trim()] ?? null;
}

export function hex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0").toUpperCase()).join("");
}

/** 가장 가까운 색 이름 (RGB 거리) */
export function nearestColorName([r, g, b]: [number, number, number]): string {
  let best = "";
  let bestD = Infinity;
  for (const [name, [x, y, z]] of Object.entries(COLORS)) {
    const d = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}
