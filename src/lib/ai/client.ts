import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessage, MessageCreateParamsNonStreaming } from "@anthropic-ai/sdk/resources/beta/messages/messages";

/**
 * Claude API 연결 (Java AiClient). API 키(ANTHROPIC_API_KEY)가 없으면 꺼진다 — AI 리뷰 요약·챗봇 화면도 숨긴다.
 * - 모델 claude-opus-5-5, 노력(effort) low: 요약·쇼핑 도움 대화는 깊은 추론이 필요 없어 비용·지연을 줄인다
 * - 서버 측 대체 모델(fallbacks: "default"): 안전 분류기가 거절하면 서버가 알맞은 모델로 다시 시도
 * - 프롬프트 캐싱: 고정된 시스템 프롬프트에 캐시 지점 + 요청 전체 자동 캐싱
 */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";
export const AI_MODEL = process.env.YANGPANG_AI_MODEL ?? "claude-opus-5-5";

export class AiUnavailableError extends Error {}

let client: Anthropic | null | undefined;

function get(): Anthropic | null {
  if (client !== undefined) return client;
  const key = process.env.ANTHROPIC_API_KEY;
  client = key ? new Anthropic({ apiKey: key, ...(process.env.YANGPANG_AI_BASE_URL ? { baseURL: process.env.YANGPANG_AI_BASE_URL } : {}) }) : null;
  return client;
}

export function aiEnabled(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

type Extra = Omit<MessageCreateParamsNonStreaming, "model" | "max_tokens" | "system" | "messages">;

/** 공통 설정(모델·effort low·대체 모델·캐시되는 시스템 프롬프트·자동 캐싱)으로 요청 */
export async function aiCreate(system: string, maxTokens: number, messages: MessageCreateParamsNonStreaming["messages"], extra: Extra = {}): Promise<BetaMessage> {
  const c = get();
  if (!c) throw new AiUnavailableError("AI 기능이 꺼져 있어요");
  try {
    return await c.beta.messages.create({
      model: AI_MODEL,
      max_tokens: maxTokens,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      cache_control: { type: "ephemeral" },
      messages,
      ...extra,
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new AiUnavailableError("AI 요청이 몰려 있어요. 잠시 뒤 다시 시도해 주세요");
    if (e instanceof Anthropic.APIConnectionError) throw new AiUnavailableError("AI 서버에 연결하지 못했어요");
    if (e instanceof Anthropic.APIError) throw new AiUnavailableError("지금은 AI가 답할 수 없어요");
    throw e;
  }
}

/** 응답의 텍스트 블록을 이어 붙인다 */
export function aiText(m: BetaMessage): string {
  return m.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
}
