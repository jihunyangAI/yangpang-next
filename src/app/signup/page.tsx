import { Logo } from "@/components/Logo";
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
    <main className="flex-1 py-10">
      <div className="mx-auto w-full max-w-md px-4">
        <h1 className="mb-2 text-center text-3xl">
          <Logo /> <span className="align-middle text-xl font-black text-gray-800">회원가입</span>
        </h1>
        <p className="mb-6 text-center text-xs text-gray-500">연구용 데모입니다. 실제 개인정보 대신 가짜 정보를 입력해 주세요.</p>
        <SignupForm initialInvite={invite} inviteReward={num(policy.INVITE_REWARD_CASH)} />
      </div>
    </main>
  );
}
