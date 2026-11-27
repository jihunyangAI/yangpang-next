import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { DAY } from "./kst";
import { categoryPath, categoryRoots, type CatNode } from "./categories";
import { searchProducts } from "./catalog";

/** 검색어 기록 · 최근 검색어 · 인기 검색어 (Java SearchLogService) */
export function normalizeKeyword(keyword: string | null | undefined): string | null {
  if (keyword == null) return null;
  const k = keyword.trim().replace(/\s+/g, " ");
  if (!k) return null;
  return k.length > 100 ? k.slice(0, 100) : k;
}

export async function logSearch(memberId: number | null, keyword: string, resultCount: number) {
  const k = normalizeKeyword(keyword);
  if (!k) return;
  await sql`insert into search_log(member_id, keyword, result_count, created_at) values (${memberId}, ${k}, ${resultCount}, ${await now()})`;
}

export async function recentKeywords(memberId: number, limit: number): Promise<string[]> {
  const rows = await sql`select keyword from search_log where member_id = ${memberId} and not hidden
    group by keyword order by max(created_at) desc limit ${limit}`;
  return rows.map((r) => r.keyword);
}

export async function hideRecent(memberId: number, keyword: string) {
  await sql`update search_log set hidden = true where member_id = ${memberId} and keyword = ${normalizeKeyword(keyword)}`;
}

export async function hideAllRecent(memberId: number) {
  await sql`update search_log set hidden = true where member_id = ${memberId}`;
}

export type Popular = { keyword: string; count: number; rising: boolean };

/** 최근 7일 인기 검색어 (결과가 있었던 검색만). 급상승 = 최근 하루가 그 전 6일 하루 평균의 2배 이상 */
export async function popularKeywords(limit: number): Promise<Popular[]> {
  const t = (await now()).getTime();
  const dayAgo = new Date(t - DAY),
    weekAgo = new Date(t - 7 * DAY);
  const rows = await sql`select keyword, count(*)::int total,
      count(*) filter (where created_at >= ${dayAgo})::int last_day,
      count(*) filter (where created_at < ${dayAgo})::int earlier
    from search_log where created_at >= ${weekAgo} and result_count > 0
    group by keyword order by total desc, keyword limit ${limit}`;
  return rows.map((r) => ({ keyword: r.keyword, count: r.total, rising: r.last_day >= 3 && r.last_day >= (r.earlier / 6) * 2 }));
}

export async function suggestFor(q: string, memberId: number | null) {
  const keyword = q.trim();
  if (!keyword) {
    return {
      kind: "empty" as const,
      loggedIn: memberId != null,
      recent: memberId == null ? [] : await recentKeywords(memberId, 8),
      popular: (await popularKeywords(10)).map((p) => ({ keyword: p.keyword, rising: p.rising })),
    };
  }
  const result = await searchProducts({ keyword, excludeSoldOut: true }, "RANKING", 1, 6);
  // 이름에 검색어가 들어간 카테고리 (최대 3개, 경로로 표시)
  const cats: { id: number; path: string }[] = [];
  const k = keyword.toLowerCase();
  const walk = async (nodes: CatNode[]) => {
    for (const n of nodes) {
      if (n.name.toLowerCase().includes(k)) cats.push({ id: n.id, path: (await categoryPath(n.id)).map((x) => x.name).join(" > ") });
      await walk(n.children);
    }
  };
  await walk(await categoryRoots());
  return { kind: "typing" as const, q: keyword, names: result.cards.map((c) => c.name), categories: cats.slice(0, 3) };
}
