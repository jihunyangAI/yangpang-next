"use server";

import { reviewSummaryAi, type AiSummary } from "@/lib/ai/review-summary";
import { AiUnavailableError } from "@/lib/ai/client";

/** 상품 상세의 AI 리뷰 요약 */
export async function loadAiReviewSummary(productId: number): Promise<{ s: AiSummary | null; error: string | null }> {
  try {
    return { s: await reviewSummaryAi(productId), error: null };
  } catch (e) {
    if (e instanceof AiUnavailableError) return { s: null, error: e.message };
    throw e;
  }
}
