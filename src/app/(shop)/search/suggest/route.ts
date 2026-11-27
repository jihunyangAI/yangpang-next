import { getMe } from "@/lib/auth";
import { suggestFor, hideRecent, hideAllRecent } from "@/lib/search-log";

/** 검색창 드롭다운 (기획서 S-02, S-03): 입력 전 최근·인기 검색어 / 입력 중 상품명·카테고리 제안 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const me = await getMe();
  return Response.json(await suggestFor(q, me?.id ?? null));
}

/** 최근 검색어 지우기 (하나 / 전체) */
export async function POST(req: Request) {
  const me = await getMe();
  const body = await req.json().catch(() => ({}));
  if (me) {
    if (body.action === "clear") await hideAllRecent(me.id);
    else if (typeof body.keyword === "string") await hideRecent(me.id, body.keyword);
  }
  return Response.json(await suggestFor("", me?.id ?? null));
}
