import Link from "next/link";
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
    <main className="flex-1 py-10">
      <div className="mx-auto w-full max-w-sm px-4 text-sm">
        <div className="mb-5 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border-4 border-rose-500 text-xl font-black text-rose-600">19</span>
          <h1 className="mt-3 text-2xl font-black">성인 인증</h1>
          <p className="mt-1 text-gray-500">만 19세 이상만 19세 이상 상품을 보고 살 수 있어요. 인증은 1년 동안 유효해요 (연구용 모의 인증).</p>
        </div>

        {me.adultVerified ? (
          <div className="rounded-3xl bg-emerald-50 p-5 text-center text-emerald-800">
            <p className="font-bold">이미 성인 인증을 했어요</p>
            <Link href={next ?? "/"} className="btn-primary mt-3 h-10 px-5">계속하기</Link>
          </div>
        ) : (
          <div className="space-y-4 rounded-3xl bg-white p-5">
            <form action={adultCodeAction.bind(null, next)} className="flex items-center justify-between gap-2">
              <span>가입한 휴대폰 <b>{maskPhone(me.phone)}</b></span>
              <button className="btn-outline h-10 shrink-0 px-3">{code != null ? "다시 받기" : "인증번호 받기"}</button>
            </form>
            {code != null && (
              <>
                <p className="rounded-md bg-brand-50 p-3 text-brand-700">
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
    </main>
  );
}
