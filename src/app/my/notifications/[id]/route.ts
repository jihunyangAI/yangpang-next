import { NextResponse } from "next/server";
import { getMe, safePath } from "@/lib/auth";
import { sql } from "@/lib/db";
import { markRead } from "@/lib/notifications";

/** 알림을 누르면 읽음 처리 후 연결된 화면으로 (사이트 안 경로만) */
export async function GET(req: Request, ctx: RouteContext<"/my/notifications/[id]">) {
  const me = await getMe();
  const url = new URL(req.url);
  if (!me) return NextResponse.redirect(new URL("/login?continue=" + encodeURIComponent(url.pathname), url));
  const id = Number((await ctx.params).id) || 0;
  await markRead(me.id, id);
  const n = (await sql`select link from notification where id = ${id} and member_id = ${me.id}`)[0];
  const safe = safePath(n?.link ?? null);
  return NextResponse.redirect(new URL(safe ?? "/my/notifications", url));
}
