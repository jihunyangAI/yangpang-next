import Link from "next/link";
import { Fan } from "@/components/Visual";
import { layoutData } from "@/lib/layout-data";
import { benefitActive, findMembership } from "@/lib/membership";
import { forLink } from "@/lib/visuals";
import { num } from "@/lib/format";
import { joinPlusAction } from "@/app/actions/plus";

export const metadata = { title: "양팡플러스 - YangPang" };

/** 양팡플러스 소개·가입 (기획서 5.8) */
export default async function PlusLandingPage() {
  const { me, policy } = await layoutData();
  const fee = policy.PLUS_MONTHLY_FEE;
  const [membership, pics] = await Promise.all([me ? findMembership(me.id) : Promise.resolve(null), forLink("/plus", 3)]);
  const benefits: [string, string, string][] = [
    ["🚚", "양팡배송 무료", "최소 주문금액 없이 무료배송"],
    ["↩️", `${policy.PLUS_RETURN_WINDOW_DAYS}일 무료 반품`, `양팡배송 상품은 ${policy.PLUS_RETURN_WINDOW_DAYS}일 안에 반품비 없이`],
    ["🏷️", "회원 전용가", "회원가가 붙은 상품을 더 싸게"],
    ["🥬", "새벽배송", "밤 12시까지 주문하면 새벽 도착"],
  ];
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-gradient-to-r from-plus to-indigo-500 py-12 text-white md:py-16">
        <div className="absolute right-[8%] top-1/2 hidden -translate-y-1/2 lg:block"><Fan urls={pics} size="lg" /></div>
        <div className="container-page relative">
          <p className="text-sm font-semibold opacity-90">양팡플러스 (연구용 데모 · 실제 청구 없음)</p>
          <h1 className="mt-2 text-3xl font-black md:text-5xl">금액 상관없이 무료배송</h1>
          <p className="mt-3 opacity-90">
            월 <b>{num(fee)}</b>원 · 첫 달 무료 · 언제든 2단계로 해지
          </p>
          <div className="mt-6">
            {!me ? (
              <Link href="/login?continue=/plus" className="btn h-12 bg-white px-6 text-base text-plus">로그인하고 가입하기</Link>
            ) : membership && benefitActive(membership) ? (
              <Link href="/my/plus" className="btn h-12 bg-white px-6 text-base text-plus">이용 중이에요 · 멤버십 관리 ›</Link>
            ) : (
              <form action={joinPlusAction}>
                <button className="btn h-12 bg-white px-6 text-base text-plus">
                  {membership == null ? "첫 달 무료로 시작하기" : `다시 가입하기 (월 ${num(fee)}원)`}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="container-page grid gap-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {benefits.map((b) => (
          <div key={b[1]} className="rounded-lg border border-gray-200 p-5">
            <p className="text-3xl">{b[0]}</p>
            <p className="mt-2 font-bold">{b[1]}</p>
            <p className="mt-1 text-sm text-gray-500">{b[2]}</p>
          </div>
        ))}
      </section>
      <p className="container-page pb-10 text-xs text-gray-500">
        · 상품에 표시되는 &quot;양팡플러스 회원가&quot;는 월 회비를 내는 회원에게만 적용되는 가격입니다. · 첫 가입은 30일 무료이고, 이후 30일마다 월 회비가
        청구됩니다(이 데모에서는 모의 기록만 남습니다). 해지해도 다음 결제일까지 혜택이 유지됩니다.
      </p>
    </main>
  );
}
