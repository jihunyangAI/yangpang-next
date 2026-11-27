"use server";

import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { getMe, hashPassword, requireMe, safePath, startSession } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { issueAutoCoupons } from "@/lib/coupons";
import { inviterOf, joined } from "@/lib/invite";
import { mergeGuestCart } from "@/lib/cart";
import {
  clearPhoneVerification, confirmPhoneCode, isPhoneVerified, issuePhoneCode, normalizedPhone, PASSWORD_RULE, strictPhone,
} from "@/lib/phone-verify";
import { clearSigned, readSigned, writeSigned } from "@/lib/signed-cookie";
import { now } from "@/lib/clock";
import { kstDate } from "@/lib/kst";
import { verifyAdult } from "@/lib/adult";

// ---------------------------------------------------------------- 회원가입 (Java SignupController)

export type PhoneMessage = { tone: "text-sale" | "text-brand-700" | "text-arrival"; text: string; code?: string };

/** 모의 인증번호 발송 → 화면에 번호를 보여 준다 */
export async function sendSignupCodeAction(phone: string): Promise<PhoneMessage> {
  const p = normalizedPhone(phone);
  if (!/^010-\d{4}-\d{4}$/.test(p)) return { tone: "text-sale", text: "010으로 시작하는 휴대폰 번호를 먼저 입력해 주세요" };
  const code = await issuePhoneCode(p);
  return { tone: "text-brand-700", text: "", code };
}

export async function confirmSignupCodeAction(phone: string, code: string): Promise<PhoneMessage> {
  const ok = await confirmPhoneCode(normalizedPhone(phone), (code ?? "").trim());
  return ok ? { tone: "text-arrival", text: "✓ 휴대폰 인증이 완료되었습니다" } : { tone: "text-sale", text: "인증번호가 맞지 않거나 시간이 지났습니다" };
}

export type SignupValues = {
  email: string; name: string; phone: string; verificationCode: string; inviteCode: string;
  agreeTerms: boolean; agreePrivacy: boolean; agreeAge: boolean; agreeMarketing: boolean;
};
export type SignupState = { values: SignupValues; errors: Record<string, string> } | null;

export async function signupAction(_prev: SignupState, f: FormData): Promise<SignupState> {
  const str = (k: string) => String(f.get(k) ?? "");
  const on = (k: string) => f.get(k) != null;
  const values: SignupValues = {
    email: str("email"), name: str("name"), phone: str("phone"), verificationCode: str("verificationCode"),
    inviteCode: str("inviteCode").trim().toUpperCase(),
    agreeTerms: on("agreeTerms"), agreePrivacy: on("agreePrivacy"), agreeAge: on("agreeAge"), agreeMarketing: on("agreeMarketing"),
  };
  const password = str("password"), passwordConfirm = str("passwordConfirm");
  const errors: Record<string, string> = {};
  const email = values.email.trim().toLowerCase();
  if (!values.email.trim()) errors.email = "이메일을 입력해 주세요";
  else if (!/^[^\s@]+@[^\s@]+$/.test(values.email.trim())) errors.email = "이메일 형식이 올바르지 않습니다";
  else if (values.email.length > 100) errors.email = "이메일은 100자까지 입력할 수 있습니다";
  if (!password.trim()) errors.password = "비밀번호를 입력해 주세요";
  else if (!PASSWORD_RULE.test(password)) errors.password = "영문, 숫자, 특수문자를 모두 포함해 8~20자로 입력해 주세요";
  if (!passwordConfirm.trim()) errors.passwordConfirm = "비밀번호를 한 번 더 입력해 주세요";
  if (!values.name.trim()) errors.name = "이름을 입력해 주세요";
  else if (values.name.length < 2 || values.name.length > 20) errors.name = "이름은 2~20자로 입력해 주세요";
  if (!values.phone.trim()) errors.phone = "휴대폰 번호를 입력해 주세요";
  else if (!/^010-?\d{4}-?\d{4}$/.test(values.phone)) errors.phone = "010으로 시작하는 휴대폰 번호를 입력해 주세요";
  if (!values.agreeTerms) errors.agreeTerms = "[필수] 이용약관에 동의해 주세요";
  if (!values.agreePrivacy) errors.agreePrivacy = "[필수] 개인정보 수집·이용에 동의해 주세요";
  if (!values.agreeAge) errors.agreeAge = "만 14세 이상만 가입할 수 있습니다";
  if (values.inviteCode.length > 12) errors.inviteCode = "초대 코드는 12자까지예요";

  if (!errors.password && !errors.passwordConfirm && password !== passwordConfirm) errors.passwordConfirm = "비밀번호가 서로 다릅니다";
  if (!errors.email && (await sql`select 1 from member where email = ${email}`).length > 0) errors.email = "이미 가입된 이메일입니다";
  const phone = normalizedPhone(values.phone);
  if (!errors.phone && !(await isPhoneVerified(phone))) errors.verificationCode = "휴대폰 인증을 완료해 주세요";
  let inviterId: number | null = null;
  if (values.inviteCode && !errors.inviteCode) {
    inviterId = await inviterOf(values.inviteCode);
    if (inviterId == null) errors.inviteCode = "초대 코드를 찾을 수 없어요. 확인하거나 비워 주세요";
  }
  if (Object.keys(errors).length > 0) return { values, errors };

  const hash = await hashPassword(password);
  const name = values.name.trim();
  let memberId: number;
  try {
    memberId = await sql.begin(async (tx) => {
      const m = (await tx`insert into member(email, password_hash, name, phone, birth_date, grade, role, status, marketing_agreed)
        values (${email}, ${hash}, ${name}, ${phone}, null, 'NORMAL', 'USER', 'ACTIVE', ${values.agreeMarketing}) returning id`)[0];
      await issueAutoCoupons(m.id, "SIGNUP", tx); // 가입 축하 쿠폰 (첫 구매 혜택)
      await joined(m.id, inviterId, tx); // 친구초대 (가입 즉시 보상)
      return m.id as number;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { values, errors: { email: "이미 가입된 이메일입니다" } };
    throw e;
  }
  await clearPhoneVerification();
  await startSession(memberId, false); // 가입 직후 자동 로그인
  await mergeGuestCart(memberId);
  await setFlash(`${name}님, 양팡에 오신 걸 환영해요!`);
  redirect("/");
}

// ---------------------------------------------------------------- 아이디·비밀번호 찾기 (Java AccountRecoveryController)

const RECOVERY = "yp_recover";
export type RecoveryState = {
  mode: "id" | "pw" | null; name: string | null; email: string | null; phone: string | null; code: string | null;
  resetMemberId: number | null; resetUntil: number | null; issued: number[];
};
const emptyRecovery = (): RecoveryState => ({ mode: null, name: null, email: null, phone: null, code: null, resetMemberId: null, resetUntil: null, issued: [] });

async function recoveryState(): Promise<RecoveryState> {
  return (await readSigned<RecoveryState>(RECOVERY)) ?? emptyRecovery();
}
const saveRecovery = (s: RecoveryState) => writeSigned(RECOVERY, s, 30 * 60);

async function back(tab: string, message: string): Promise<never> {
  await setFlash(message);
  redirect("/find-account?tab=" + tab);
}

/** no***@example.com */
function maskEmail(email: string) {
  const at = email.indexOf("@");
  if (at <= 0) return email;
  const id = email.slice(0, at);
  const shown = id.length <= 2 ? id.slice(0, 1) : id.slice(0, 2);
  return shown + "*".repeat(Math.max(3, id.length - shown.length)) + email.slice(at);
}

export async function recoveryCodeAction(f: FormData) {
  const tab = f.get("mode") === "pw" ? "pw" : "id";
  const name = f.get("name") == null ? null : String(f.get("name"));
  const email = f.get("email") == null ? null : String(f.get("email"));
  const s = await recoveryState();
  const t = Date.now();
  s.issued = s.issued.filter((x) => x >= t - 600_000);
  if (s.issued.length >= 5) await back(tab, "인증번호를 너무 많이 요청했어요. 10분 뒤 다시 시도해 주세요");
  const p = strictPhone(String(f.get("phone") ?? ""));
  if (p == null) await back(tab, "010으로 시작하는 휴대폰 번호를 입력해 주세요");
  if (tab === "id" && (name == null || !name.trim())) await back(tab, "이름을 입력해 주세요");
  if (tab === "pw" && (email == null || !email.includes("@"))) await back(tab, "가입한 이메일을 입력해 주세요");
  s.mode = tab;
  s.name = name == null ? null : name.trim();
  s.email = email == null ? null : email.trim().toLowerCase();
  s.phone = p;
  s.resetMemberId = null;
  s.resetUntil = null;
  // 가입 여부와 상관없이 같은 화면을 보여 준다 (회원 존재 여부를 흘리지 않음)
  s.code = await issuePhoneCode(p!);
  s.issued.push(t);
  await saveRecovery(s);
  redirect("/find-account?tab=" + tab);
}

export type FoundAccount = { maskedEmail: string; joinedAt: string };

/** 인증번호 확인. 아이디 찾기는 결과를 돌려주고(화면에 표시), 비밀번호 찾기는 재설정 화면으로 */
export async function recoveryVerifyAction(f: FormData): Promise<void> {
  const s = await recoveryState();
  if (s.mode == null) redirect("/find-account");
  if (!(await confirmPhoneCode(s.phone!, String(f.get("code") ?? "").trim()))) await back(s.mode, "인증번호가 맞지 않거나 3분이 지났어요");
  await clearPhoneVerification();
  s.code = null;
  const digits = s.phone!.replaceAll("-", "");
  if (s.mode === "id") {
    const rows = await sql`select email, created_at from member where name = ${s.name} and regexp_replace(phone, '\\D', '', 'g') = ${digits} order by id`;
    const found: FoundAccount[] = rows.map((r) => ({ maskedEmail: maskEmail(r.email), joinedAt: kstDate(new Date(r.created_at)) }));
    // 결과는 한 번만 보여 준다 (다음 화면에서 쿠키를 지움)
    await writeSigned(RECOVERY + "_found", { found }, 120);
    await clearSigned(RECOVERY);
    redirect("/find-account?tab=id&found=1");
  }
  const m = (await sql`select id from member where lower(email) = ${s.email} and regexp_replace(phone, '\\D', '', 'g') = ${digits}`)[0];
  if (!m) {
    await clearSigned(RECOVERY);
    await back("pw", "입력한 이메일과 휴대폰 번호가 일치하는 회원이 없어요");
  }
  s.resetMemberId = m.id;
  s.resetUntil = Date.now() + 300_000;
  await saveRecovery(s);
  redirect("/find-account/reset");
}

const canReset = (s: RecoveryState) => s.resetMemberId != null && s.resetUntil != null && Date.now() < s.resetUntil;

export async function recoveryResetAction(f: FormData) {
  const s = await recoveryState();
  if (!canReset(s)) await back("pw", "휴대폰 인증부터 다시 해 주세요");
  const password = String(f.get("password") ?? ""), confirm = String(f.get("passwordConfirm") ?? "");
  if (!PASSWORD_RULE.test(password)) {
    await setFlash("비밀번호는 영문·숫자·특수문자를 섞어 8~20자로 정해 주세요");
    redirect("/find-account/reset");
  }
  if (password !== confirm) {
    await setFlash("비밀번호 확인이 일치하지 않아요");
    redirect("/find-account/reset");
  }
  await sql`update member set password_hash = ${await hashPassword(password)}, updated_at = now() where id = ${s.resetMemberId}`;
  await clearSigned(RECOVERY);
  await setFlash("비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요");
  redirect("/login");
}

/** 화면용: 지금 진행 상태 (이 탭의 것만), 재설정 가능 여부, 한 번짜리 찾기 결과 */
export async function recoveryView(tab: string) {
  const s = await recoveryState();
  const found = (await readSigned<{ found: FoundAccount[] }>(RECOVERY + "_found"))?.found ?? null;
  return {
    s: s.mode != null && s.mode === tab ? { name: s.name, email: s.email, phone: s.phone, code: s.code } : null,
    canReset: canReset(s),
    resetEmail: s.email ? maskEmail(s.email) : null,
    found,
  };
}

export async function redirectIfLoggedIn() {
  if (await getMe()) redirect("/my/profile");
}

// ---------------------------------------------------------------- 성인 인증 (Java AdultVerificationController)

const ADULT_CODE = "yp_adult_code";

function adultRedirect(next: string | null): never {
  const safe = safePath(next);
  redirect("/adult-verify" + (safe == null ? "" : "?continue=" + encodeURIComponent(safe)));
}

export async function adultCodeAction(next: string | null) {
  const me = await requireMe();
  const code = await issuePhoneCode(me.phone);
  await writeSigned(ADULT_CODE, { code, at: (await now()).getTime() }, 60 * 60);
  adultRedirect(next);
}

export async function adultVerifyAction(next: string | null, f: FormData) {
  const me = await requireMe();
  if (!(await confirmPhoneCode(me.phone, String(f.get("code") ?? "").trim()))) {
    await setFlash("인증번호가 맞지 않거나 3분이 지났어요");
    adultRedirect(next);
  }
  const birth = String(f.get("birth") ?? "").trim();
  try {
    await verifyAdult(me.id, birth);
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
    adultRedirect(next);
  }
  await clearPhoneVerification();
  await clearSigned(ADULT_CODE);
  await setFlash("성인 인증을 마쳤어요 (1년 동안 유효, 모의)");
  redirect(safePath(next) ?? "/my/profile");
}

export async function adultCodeShown(): Promise<string | null> {
  return (await readSigned<{ code: string }>(ADULT_CODE))?.code ?? null;
}
