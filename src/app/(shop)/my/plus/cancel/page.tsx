import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { findMembership } from "@/lib/membership";
import { fmtDate } from "@/lib/kst";
import { cancelPlusAction } from "@/app/actions/plus";

export const metadata = { title: "양팡플러스 해지 - YangPang" };

/** 해지 2단계 중 마지막 화면. 설득 화면을 여러 번 넣지 않는다 (기획서 5.8) */
export default async function PlusCancelPage() {
  const me = await requireMe();
  const m = await findMembership(me.id);
  return (
    <main className="flex-1 py-10">
      <div className="mx-auto w-full max-w-md px-4 text-sm">
        <div className="card p-6">
          <h1 className="text-2xl font-extrabold tracking-tight">양팡플러스를 해지할까요?</h1>
          {m && (
            <p className="mt-3 text-gray-600">
              해지해도 <b>{fmtDate(m.currentPeriodEnd)}</b>까지는 무료배송·회원가 혜택이 그대로 유지되고, 그 뒤로는 청구되지 않아요.
            </p>
          )}
          <form action={cancelPlusAction} className="mt-6 flex gap-2">
            <Link href="/my/plus" className="btn-outline flex-1">돌아가기</Link>
            <button className="btn-primary flex-1 bg-gray-900 hover:bg-gray-800">해지 완료하기</button>
          </form>
        </div>
      </div>
    </main>
  );
}
