import "server-only";
import { cache } from "react";
import { sql } from "./db";
import { getMe } from "./auth";
import { categoryRoots } from "./categories";
import { readGuestCart } from "./guest-cart";
import { policies } from "./policy";

/** 모든 화면에서 쓰는 공통 데이터 (Java GlobalModelAdvice) */
export const layoutData = cache(async () => {
  const me = await getMe();
  const [roots, cartCount, unread, policy] = await Promise.all([
    categoryRoots(),
    me
      ? sql`select count(*)::int as n from cart_item where member_id = ${me.id}`.then((r) => r[0].n as number)
      : readGuestCart().then((g) => g.length),
    me
      ? sql`select count(*)::int as n from notification where member_id = ${me.id} and read_at is null`.then((r) => r[0].n as number)
      : Promise.resolve(0),
    policies(),
  ]);
  return { me, roots, cartCount, unread, policy, aiEnabled: !!process.env.ANTHROPIC_API_KEY };
});
