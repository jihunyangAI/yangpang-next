/** 금액·숫자 표시 (Thymeleaf #numbers.formatInteger(x, 1|3, 'COMMA')와 같은 결과) */
export function won(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString("ko-KR") + "원";
}

export function num(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString("ko-KR");
}

/** 별점 0~5 → 0~100% */
export function ratingPercent(r: number | string | null | undefined): number {
  return Math.trunc(Number(r ?? 0) * 20);
}

/** 별점 표시 (4.0 → "4.0") */
export function ratingText(r: number | string | null | undefined): string {
  return Number(r ?? 0).toFixed(1);
}

/** 이메일 가리기 (ab***@example.com) */
export function maskEmail(email: string): string {
  const [id, domain] = email.split("@");
  return (id.length <= 2 ? id[0] + "*" : id.slice(0, 2) + "*".repeat(Math.min(3, id.length - 2))) + "@" + domain;
}

/** 이름 가리기 (김*수) */
export function maskName(name: string): string {
  if (!name) return "";
  if (name.length <= 1) return name;
  if (name.length === 2) return name[0] + "*";
  return name[0] + "*".repeat(name.length - 2) + name[name.length - 1];
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
