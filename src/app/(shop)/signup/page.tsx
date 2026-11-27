import { AuthFrame } from "@/components/AuthFrame";
import { SignupForm } from "@/components/client/SignupForm";
import { layoutData } from "@/lib/layout-data";
import { num } from "@/lib/format";

export const metadata = { title: "회원가입 - YangPang" };

/** 회원가입 (기획서 M-01, M-02). ?invite=코드 로 들어오면 초대 코드를 미리 채운다 */
export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { policy } = await layoutData();
  const sp = await searchParams;
  const invite = typeof sp.invite === "string" ? sp.invite.trim().toUpperCase() : "";
  return (
    <AuthFrame title="회원가입" width="max-w-md">
      <SignupForm initialInvite={invite} inviteReward={num(policy.INVITE_REWARD_CASH)} />
      <p className="mt-4 text-center text-xs text-gray-500">연구용 데모입니다. 실제 개인정보 대신 가짜 정보를 입력해 주세요.</p>
    </AuthFrame>
  );
}
