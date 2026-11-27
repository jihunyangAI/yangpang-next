import { recoveryView, redirectIfLoggedIn } from "@/app/actions/member";
import { FindAccountView } from "@/components/FindAccountView";

export const metadata = { title: "아이디·비밀번호 찾기 - YangPang" };

/** 아이디(이메일)·비밀번호 찾기 (기획서 §12, 모의 휴대폰 인증) */
export default async function FindAccountPage({ searchParams }: PageProps<"/find-account">) {
  await redirectIfLoggedIn();
  const sp = await searchParams;
  const tab = sp.tab === "pw" ? "pw" : "id";
  const v = await recoveryView(tab);
  const found = tab === "id" && sp.found !== undefined ? v.found : null;
  return <FindAccountView tab={tab} s={v.s} found={found} notice={sp.reverify !== undefined ? "휴대폰 인증부터 다시 해 주세요" : null} />;
}
