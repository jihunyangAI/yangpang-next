/* eslint-disable @next/next/no-img-element */
/** 사진과 함께 쓰는 공통 조각 (Java fragments/visual). 장식용이라 alt는 비운다 */

/** 겹쳐 펼친 사진 카드 3장 (배너·전문관 머리 오른쪽). size: 'lg'(배너) / 'md'(머리) */
export function Fan({ urls, size }: { urls: string[]; size: "lg" | "md" }) {
  const lg = size === "lg";
  const cls = (i: number) =>
    lg
      ? i === 0
        ? "left-0 top-10 h-44 w-44 -rotate-6"
        : i === 1
          ? "left-[150px] top-0 z-10 h-52 w-52 rotate-3"
          : "left-[80px] top-[120px] z-20 h-32 w-32 -rotate-2"
      : i === 0
        ? "left-0 top-6 h-32 w-32 -rotate-6"
        : i === 1
          ? "left-[110px] top-0 z-10 h-36 w-36 rotate-3"
          : "left-[60px] top-[92px] z-20 h-24 w-24 -rotate-2";
  return (
    <div className={`pointer-events-none relative ${lg ? "h-[250px] w-[340px]" : "h-[170px] w-[250px]"}`} aria-hidden="true">
      {urls.slice(0, 3).map((u, i) => (
        <img key={i} src={u} alt="" loading="lazy" className={`absolute rounded-[22px] object-cover shadow-xl ring-4 ring-white/80 ${cls(i)}`} />
      ))}
    </div>
  );
}

/** 사진 세 칸 띠 (카드 윗부분) */
export function Strip({ urls, height }: { urls: string[]; height: string }) {
  return (
    <div className={`grid grid-cols-3 gap-0.5 ${height}`} aria-hidden="true">
      {urls.map((u, i) => (
        <img key={i} src={u} alt="" loading="lazy" className="h-full w-full object-cover" />
      ))}
    </div>
  );
}

/** 작은 사진 줄 (모바일 머리 등) */
export function Row({ urls }: { urls: string[] }) {
  return (
    <div className="flex gap-2" aria-hidden="true">
      {urls.map((u, i) => (
        <img key={i} src={u} alt="" loading="lazy" className="h-14 w-14 rounded-xl object-cover ring-2 ring-white/70" />
      ))}
    </div>
  );
}
