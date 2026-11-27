import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { policyHistory, policySettings, type PolicySetting } from "@/lib/admin/ops";
import { num } from "@/lib/format";
import { fmtDateTime } from "@/lib/kst";
import { updatePolicyAction } from "@/app/actions/admin-ops";

export const metadata = { title: "운영 기준값 - YangPang 관리자" };

/** 운영 기준값 (배송비·반품 기간·수수료율 등). 바꾸면 이유와 함께 이력이 남는다 (Java admin/policies.html) */
export default async function AdminPoliciesPage() {
  await requireAdmin();
  const [settings, history] = await Promise.all([policySettings(), policyHistory(30)]);
  const groups = new Map<string, PolicySetting[]>();
  for (const s of settings) {
    if (!groups.has(s.category)) groups.set(s.category, []);
    groups.get(s.category)!.push(s);
  }
  return (
    <main className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">운영 기준값</h1>
        <p className="text-xs text-gray-500">
          배송비·반품 기간·적립률·수수료율 등을 바꿀 수 있어요. 바꾼 값은 <b>새로 계산하는 것부터</b> 적용되고,
          이미 만든 주문·결제 금액은 그대로예요 (단, 아직 지급하지 않은 정산은 바로 다음 시뮬레이터 실행 때 새 수수료율로 다시 계산돼요). 바꿀 때마다 이유와 함께 이력이 남아요.
          FAQ 문구에 적힌 숫자는 <Link href="/admin/faq" className="underline">FAQ 관리</Link>에서 따로 고쳐 주세요.
        </p>
      </div>

      {[...groups.entries()].map(([category, list]) => (
        <section key={category} className="overflow-hidden rounded-lg bg-white">
          <h2 className="border-b border-gray-100 px-4 py-3 font-bold">{category}</h2>
          <div className="divide-y divide-gray-100">
            {list.map((s) => (
              <form key={s.key} action={updatePolicyAction.bind(null, s.key)} className="grid items-center gap-2 px-4 py-3 text-sm md:grid-cols-[1fr_190px_1fr_auto]">
                <div className="min-w-0">
                  <p className="font-semibold">{s.label}</p>
                  <p className="text-xs text-gray-500">{s.description}</p>
                  {s.updatedBy != null && <p className="text-[11px] text-gray-400">{"마지막 변경 " + fmtDateTime(s.updatedAt) + " · " + s.updatedBy}</p>}
                </div>
                <label className="flex items-center gap-1">
                  <input type="number" name="value" required defaultValue={s.value} min={s.min} max={s.max} className="input h-9 w-28 py-0 text-right text-sm" aria-label={s.label} />
                  <span className="text-gray-500">{s.unit}</span>
                  <span className="text-[11px] text-gray-400">{`(${s.min}~${num(s.max)})`}</span>
                </label>
                <input name="reason" maxLength={200} className="input h-9 py-0 text-sm" placeholder="바꾸는 이유 (5자 이상)" aria-label="바꾸는 이유" />
                <button className="btn-outline h-9 px-4 text-sm">저장</button>
              </form>
            ))}
          </div>
        </section>
      ))}

      <section className="rounded-lg bg-white">
        <h2 className="border-b border-gray-100 px-4 py-3 font-bold">변경 이력</h2>
        {history.length === 0 && <p className="px-4 py-6 text-center text-sm text-gray-400">아직 바꾼 적이 없어요 (모두 기본값)</p>}
        <ul className="divide-y divide-gray-100 text-xs">
          {history.map((h, i) => (
            <li key={i} className="flex flex-wrap gap-x-3 px-4 py-2">
              <span className="text-gray-400">{fmtDateTime(h.changedAt)}</span>
              <b>{h.label}</b>
              <span>{num(h.oldValue) + " → " + num(h.newValue) + h.unit}</span>
              <span className="text-gray-600">{h.reason}</span>
              <span className="text-gray-400">{h.changedBy}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
