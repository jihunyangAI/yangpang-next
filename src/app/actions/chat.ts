"use server";

import { getMe } from "@/lib/auth";
import { aiEnabled } from "@/lib/ai/client";
import { askChat, type Plain, type Turn } from "@/lib/ai/chat";

/** 쇼핑 도우미에게 질문 (지난 대화는 브라우저가 함께 보낸다) */
export async function chatAction(history: Plain[], message: string): Promise<{ turns: Turn[]; plain: Plain[] }> {
  if (!aiEnabled()) return { turns: [{ role: "error", html: "AI 기능이 꺼져 있어요" }], plain: [] };
  const me = await getMe();
  return askChat(history, me?.id ?? null, message);
}
