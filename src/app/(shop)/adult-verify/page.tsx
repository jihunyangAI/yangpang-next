import Link from "next/link";
import { AuthFrame } from "@/components/AuthFrame";
import { requireMe, safePath } from "@/lib/auth";
import { birthDateOf, maskPhone } from "@/lib/adult";
import { adultCodeAction, adultCodeShown, adultVerifyAction } from "@/app/actions/member";

export const metadata = { title: "성인 인증 - YangPang" };

/** 성인 인증 (모의): 가입한 휴대폰으로 받은 모의 인증번호 + 생년월일 */
export default async function AdultVerifyPage({ searchParams }: PageProps<"/adult-verify">) {
  const me = await requireMe();
  const sp = await searchParams;
  const next = safePath(typeof sp.continue === "string" ? sp.continue : null);
  const [birth, code] = await Promise.all([birthDateOf(me.id), adultCodeShown()]);
  return (
    <AuthFrame title="성인 인증">
      <div className="text-sm">
        <div className="card mb-3 flex items-center gap-3 p-4">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-brand-600 text-base font-extrabold text-brand-600">19</span>
          <p className="text-gray-600">만 19세 이상만 19세 이상 상품을 보고 살 수 있어요. 인증은 1년 동안 유효해요 (연구용 모의 인증).</p>
        </div>

        {me.adultVerified ? (
          <div className="card p-6 text-center text-fresh">
            <p className="font-bold">이미 성인 인증을 했어요</p>
            <Link href={next ?? "/"} className="btn-primary mt-3 h-10 px-5">계속하기</Link>
          </div>
        ) : (
          <div className="space-y-4 card p-5">
            <form action={adultCodeAction.bind(null, next)} className="flex items-center justify-between gap-2">
              <span>가입한 휴대폰 <b>{maskPhone(me.phone)}</b></span>
              <button className="btn-outline h-10 shrink-0 px-3">{code != null ? "다시 받기" : "인증번호 받기"}</button>
            </form>
            {code != null && (
              <>
                <p className="rounded-lg bg-brand-50 p-3 text-brand-700">
                  [모의 SMS] 인증번호 <b className="tracking-widest">{code}</b> (3분 안에 입력, 실제 문자 없음)
                </p>
                <form action={adultVerifyAction.bind(null, next)} className="space-y-3">
                  <label className="block">
                    <span className="mb-1 block font-semibold">생년월일</span>
                    <input type="date" name="birth" required defaultValue={birth ?? undefined} className="input" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold">인증번호</span>
                    <input name="code" required inputMode="numeric" maxLength={6} className="input" placeholder="6자리" />
                  </label>
                  <button className="btn-primary h-11 w-full">성인 인증하기</button>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </AuthFrame>
  );
}
