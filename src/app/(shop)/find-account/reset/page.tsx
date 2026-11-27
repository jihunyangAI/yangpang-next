import { redirect } from "next/navigation";
import { recoveryResetAction, recoveryView } from "@/app/actions/member";
import { FindAccountView } from "@/components/FindAccountView";

export const metadata = { title: "아이디·비밀번호 찾기 - YangPang" };

/** 비밀번호 재설정 (휴대폰 인증 후 5분 안에) */
export default async function ResetPasswordPage() {
  const v = await recoveryView("pw");
  if (!v.canReset) redirect("/find-account?tab=pw&reverify");
  return <FindAccountView tab="pw" s={null} found={null} resetEmail={v.resetEmail} resetAction={recoveryResetAction} />;
}
