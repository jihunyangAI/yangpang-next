/**
 * 하늘에서 달려 내려오는 산타 썰매 (직접 그린 SVG 실루엣, 캐릭터 저작물 아님).
 * 붉은 바탕에서 잘 보이도록 크림색 실루엣 + 금색 고삐, 뒤로 반짝이 꼬리.
 * 움직임은 globals.css의 .yp-sleigh(경로) / .yp-sleigh-bob(흔들림) / .yp-gallop(다리), reduced-motion이면 멈춘 채 한쪽에 둔다.
 */
export function SantaSleigh() {
  const cream = "#fff6e8";
  const gold = "#e8c46a";
  // 순록 한 마리 (왼쪽을 보고 달리는 모습). x만큼 옆으로 옮겨 두 마리를 그린다
  const deer = (x: number, delay: string) => (
    <g transform={`translate(${x} 0)`}>
      {/* 뿔 */}
      <path d="M14 14 L10 4 M10 4 L6 2 M10 4 L12 0 M17 13 L19 3 M19 3 L23 1 M19 3 L17 -1" stroke={cream} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* 머리·목 */}
      <path d="M4 20 C6 15 12 13 16 15 L22 24 L18 27 C15 23 11 21 7 22 Z" fill={cream} />
      <circle cx="3.5" cy="20.5" r="2" fill="#ff5a4e" />
      {/* 몸통 */}
      <path d="M18 24 C24 20 40 20 46 24 C49 27 48 32 44 34 C36 37 24 36 19 33 C16 31 16 27 18 24 Z" fill={cream} />
      <path d="M46 25 L52 21" stroke={cream} strokeWidth="2.5" strokeLinecap="round" />
      {/* 다리 (앞뒤로 접었다 폈다) */}
      <g className="yp-gallop" style={{ animationDelay: delay }} stroke={cream} strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M22 33 L14 38 L10 37" />
        <path d="M26 34 L22 42" />
        <path d="M40 34 L48 39 L52 38" />
        <path d="M44 33 L50 31" />
      </g>
    </g>
  );
  return (
    <svg viewBox="0 0 250 70" className="h-full w-full overflow-visible" aria-hidden="true">
      {/* 반짝이 꼬리 (썰매 뒤쪽 = 오른쪽 위) */}
      <g fill={gold}>
        {[
          [214, 36, 2.2, 0.9], [226, 30, 1.6, 0.75], [238, 26, 2, 0.6], [250, 20, 1.3, 0.5], [262, 16, 1.7, 0.4],
          [276, 10, 1.1, 0.3], [290, 6, 1.4, 0.22], [222, 42, 1.2, 0.6], [244, 34, 1, 0.4], [268, 24, 0.9, 0.3],
        ].map(([cx, cy, r, o], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} opacity={o} className="yp-twinkle" style={{ animationDelay: `${(i % 5) * 0.18}s` }} />
        ))}
      </g>

      {deer(0, "0s")}
      {deer(56, "-0.18s")}

      {/* 고삐 */}
      <path d="M46 26 C70 30 92 30 108 28 M102 26 C120 30 140 34 152 36" stroke={gold} strokeWidth="1.4" fill="none" />

      {/* 썰매 */}
      <g>
        {/* 선물 자루 */}
        <path d="M178 22 C176 12 186 6 194 10 C202 6 210 14 204 24 Z" fill={gold} opacity="0.95" />
        <path d="M188 9 L192 4 L196 9" stroke={gold} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* 산타: 모자·얼굴·수염·몸 */}
        <path d="M160 14 C162 6 170 2 176 6 L172 12 Z" fill={cream} />
        <circle cx="176.5" cy="6" r="2.2" fill={cream} />
        <circle cx="166" cy="17" r="5" fill={cream} />
        <path d="M158 20 C160 30 172 30 174 20" fill={cream} />
        <path d="M162 24 C162 18 176 16 180 24 L180 32 L160 32 Z" fill={cream} />
        <path d="M160 24 L150 28" stroke={cream} strokeWidth="2.6" strokeLinecap="round" />
        {/* 썰매 몸체 */}
        <path d="M148 30 C150 40 160 44 178 44 L206 44 C212 44 214 38 212 30 L208 24 L200 30 L156 30 Z" fill={cream} />
        <path d="M150 30 L206 30" stroke={gold} strokeWidth="1.5" />
        {/* 썰매 날 */}
        <path d="M150 50 L210 50 C220 50 222 44 216 40 M162 44 L160 50 M200 44 L198 50" stroke={gold} strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
