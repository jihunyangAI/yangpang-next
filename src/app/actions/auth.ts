"use server";

import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { checkPassword, endSession, safePath, startSession } from "@/lib/auth";
import { mergeGuestCart } from "@/lib/cart";

/** 로그인 (Spring Security 폼 로그인과 같은 규칙: 실패하면 /login?error) */
export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") != null;
  const cont = safePath(String(formData.get("continue") ?? ""));
  const rows = await sql`select id, password_hash, status from member where email = ${email}`;
  const m = rows[0];
  if (!m || m.status !== "ACTIVE" || !(await checkPassword(password, m.password_hash))) {
    redirect("/login?error" + (cont ? "&continue=" + encodeURIComponent(cont) : ""));
  }
  await startSession(m.id, remember);
  await mergeGuestCart(m.id); // 비회원 장바구니를 회원 장바구니로 합친다
  redirect(cont ?? "/");
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}
