import { requireAdmin } from "@/lib/auth";
import { clockState, now } from "@/lib/clock";
import { fmtDateTime } from "@/lib/kst";
import { statusLabel } from "@/lib/order-status";
import { orderStatusCounts } from "@/lib/admin/ops";
import { simAutoAction, simJumpAction, simResetAction, simSpeedAction, simTickAction } from "@/app/actions/admin-ops";

export const metadata = { title: "시뮬레이터 - YangPang 관리자" };
export const dynamic = "force-dynamic";

/** 시뮬레이터 제어판: 시계 배속·건너뛰기, 자동 실행, 즉시 실행 (Java admin/simulator.html) */
export default async function AdminSimulatorPage() {
  await requireAdmin();
  const [t, { speed, autoRun }, counts] = await Promise.all([now(), clockState(), orderStatusCounts()]);
  return (
    <main className="max-w-3xl space-y-4">
      <h1 className="text-xl font-bold">시뮬레이터</h1>
      <p className="text-xs text-gray-500">앱의 &quot;지금&quot;을 빨리 감아 배송 진행·자동 구매확정·미결제 주문 취소를 확인합니다. 도착 예정일, 주문 시각 등 화면의 모든 시각이 이 시계를 따릅니다.</p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg bg-white p-5">
          <p className="text-gray-500">시뮬레이션 시각</p>
          <p className="mt-1 text-2xl font-extrabold">{fmtDateTime(t)}</p>
          <p className="mt-1 text-gray-600">
            배속 <b>{speed + "x"}</b>{" "}
            {speed > 1 && <span className="text-xs text-gray-400">{`(실제 1분 = ${speed / 60}시간)`}</span>}
          </p>
          <p className="mt-1 text-gray-600">자동 실행 <b>{autoRun ? "켜짐 (5초마다)" : "꺼짐"}</b></p>
        </div>
        <div className="rounded-lg bg-white p-5">
          <p className="mb-2 text-gray-500">주문 상태 현황</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
            {[...counts.entries()].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-gray-600">{statusLabel(k)}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="space-y-3 rounded-lg bg-white p-5">
        <p className="font-bold">배속</p>
        <div className="flex flex-wrap gap-2">
          {[1, 60, 360, 1440].map((s) => (
            <form key={s} action={simSpeedAction.bind(null, s)}>
              <button className={`btn-outline ${speed === s ? "border-brand-600 text-brand-700" : ""}`}>
                {s + "x" + (s === 60 ? " (1분=1시간)" : s === 1440 ? " (1분=1일)" : "")}
              </button>
            </form>
          ))}
        </div>
        <p className="pt-2 font-bold">건너뛰기 <span className="text-xs font-normal text-gray-400">(건너뛴 뒤 바로 한 번 실행)</span></p>
        <div className="flex flex-wrap gap-2">
          {[1, 6, 24, 72, 168].map((h) => (
            <form key={h} action={simJumpAction.bind(null, h)}>
              <button className="btn-outline">{"+" + (h >= 24 ? h / 24 + "일" : h + "시간")}</button>
            </form>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
          <form action={simTickAction}><button className="btn-primary">지금 한 번 실행</button></form>
          <form action={simAutoAction.bind(null, !autoRun)}>
            <button className="btn-outline">{autoRun ? "자동 실행 끄기" : "자동 실행 켜기"}</button>
          </form>
          <form action={simResetAction}><button className="btn-outline">실제 시각으로 되돌리기</button></form>
        </div>
      </div>

      <div className="rounded-lg bg-white p-5 text-xs text-gray-600">
        <p className="mb-1 font-bold text-gray-800">진행 규칙</p>
        <p>결제완료 →(30분) 상품준비중 →(2시간) 출고완료 →(3시간) 배송중 →(도착 예정일 14시, 프레시 06시) 배송완료 →(7일) 자동 구매확정</p>
        <p>상품 20개 중 1개꼴로 하루 지연 · 결제 화면에서 10분 안에 결제하지 않으면 주문 취소·재고 복구 · 가상계좌는 10명 중 7명이 2시간 뒤 입금, 나머지는 24시간 기한 초과로 취소</p>
        <p className="mt-1 text-gray-400">이 배포판(Vercel)은 상시 서버가 없어서, 자동 실행은 누군가 화면을 열 때마다 최대 5초에 한 번 밀린 작업을 따라잡는 방식이에요.</p>
      </div>
    </main>
  );
}
