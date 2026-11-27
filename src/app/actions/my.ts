"use server";

import { redirect } from "next/navigation";
import { checkPassword, hashPassword, requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { BusinessError, setFlash } from "@/lib/flash";
import { bool, str } from "@/lib/form-action";
import { requestTaxInvoice } from "@/lib/biz";

/** 비즈: 세금계산서 요청 (모의 발행) */
export async function taxInvoiceAction(orderNo: string, f: FormData) {
  const me = await requireMe();
  try {
    await requestTaxInvoice(me.id, orderNo, {
      businessNo: String(f.get("businessNo") ?? ""),
      companyName: String(f.get("companyName") ?? ""),
      ceoName: String(f.get("ceoName") ?? ""),
      email: String(f.get("email") ?? ""),
    });
    await setFlash("세금계산서를 요청했어요. 1시간 안에 발행돼요 (모의)");
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
  }
  redirect(`/my/orders/${orderNo}`);
}

/** 회원정보 저장 (이름·마케팅 수신 동의) */
export async function updateProfileAction(f: FormData) {
  const me = await requireMe();
  const name = str(f, "name").trim();
  if (name.length < 2 || name.length > 20) {
    await setFlash("이름은 2~20자로 입력해 주세요");
    redirect("/my/profile");
  }
  await sql`update member set name = ${name}, marketing_agreed = ${bool(f, "marketingAgreed")} where id = ${me.id}`;
  await setFlash("회원정보를 저장했어요 (이름은 다시 로그인하면 헤더에 반영돼요)");
  redirect("/my/profile");
}

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,20}$/;

export async function changePasswordAction(f: FormData) {
  const me = await requireMe();
  const cur = str(f, "currentPassword");
  const next = str(f, "newPassword");
  const confirm = str(f, "newPasswordConfirm");
  const m = (await sql`select password_hash from member where id = ${me.id}`)[0];
  let error: string | null = null;
  if (!(await checkPassword(cur, m.password_hash))) error = "현재 비밀번호가 맞지 않습니다";
  else if (!PASSWORD_RULE.test(next)) error = "새 비밀번호는 영문, 숫자, 특수문자를 모두 포함해 8~20자로 입력해 주세요";
  else if (next !== confirm) error = "새 비밀번호가 서로 다릅니다";
  if (error) {
    await setFlash(error);
    redirect("/my/profile");
  }
  await sql`update member set password_hash = ${await hashPassword(next)} where id = ${me.id}`;
  await setFlash("비밀번호를 바꿨어요");
  redirect("/my/profile");
}
