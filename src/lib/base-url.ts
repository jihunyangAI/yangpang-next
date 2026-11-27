import "server-only";
import { headers } from "next/headers";

/** 지금 요청의 사이트 주소 (Java PartnersController.baseUrl) */
export async function baseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https")}://${host}`;
}
