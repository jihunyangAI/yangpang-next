/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import { giftView } from "@/lib/gifts";
import { ENTRANCE_LABEL } from "@/lib/checkout";
import { statusLabel, step } from "@/lib/order-status";
import { fmtDateTime, fmtDay } from "@/lib/kst";
import { acceptGiftAction } from "@/app/actions/gift";

export const metadata = { title: "선물이 도착했어요 - YangPang" };

/** 선물 받기 (M4 ④). 로그인 없이 열린다. 받는 분 화면에는 가격을 보여 주지 않는다 */
export default async function GiftPage({ params }: PageProps<"/gift/[token]">) {
  const token = decodeURIComponent((await params).token);
  const v = await giftView(token);
  if (!v) notFound();
  const g = v.gift, o = v.order;
  const received = !v.acceptable && !v.canceled && !v.unpaid;
  return (
    <main className="flex-1 py-8">
      <div className="mx-auto w-full max-w-lg px-4 text-sm">
        <div className="rounded-3xl bg-white p-6">
          <p className="text-center text-4xl">🎁</p>
          <h1 className="mt-3 text-center text-xl font-bold">{g.recipient_name}님, {g.sender_name}님이 보낸 선물이에요</h1>
          {g.message != null && <p className="mx-auto mt-3 max-w-sm rounded-2xl bg-rose-50 px-4 py-3 text-center text-rose-900">“{g.message}”</p>}
          <p className="mt-3 text-center text-xs text-gray-400">연구용 가상 쇼핑몰의 모의 선물이에요. 실제로 배송되지 않아요.</p>

          <ul className="mt-5 divide-y divide-gray-100 rounded-2xl border border-gray-100">
            {v.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 p-3">
                <img src={i.image_url} alt="" className="h-14 w-14 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2">{i.product_name}</p>
                  <p className="text-xs text-gray-500">
                    {i.option_text != null && <span>{i.option_text} · </span>}
                    <span>{i.quantity}개</span>
                  </p>
                  {received && (
                    <p className="mt-0.5 text-xs font-semibold text-arrival">
                      {statusLabel(i.status)}
                      {step(i.status) >= 1 && step(i.status) < 5 ? ` · ${fmtDay(i.promised_date)} 도착 예정` : ""}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* 취소·만료 */}
          {v.canceled && (
            <div className="mt-5 rounded-2xl bg-gray-100 p-4 text-center text-gray-600">
              <p className="font-bold">{g.status === "EXPIRED" ? "배송지 입력 기한이 지나 선물이 취소되었어요" : "보내는 분이 선물을 취소했어요"}</p>
            </div>
          )}

          {/* 결제 전 */}
          {v.unpaid && <div className="mt-5 rounded-2xl bg-yellow-50 p-4 text-center text-yellow-800">보내는 분의 결제가 끝나면 배송지를 입력할 수 있어요.</div>}

          {/* 받은 뒤 */}
          {received && (
            <div className="mt-5 rounded-2xl bg-emerald-50 p-4 text-emerald-800">
              <p className="font-bold">배송지를 받았어요</p>
              <p className="mt-1">({o.zipcode}) {o.address1} {o.address2 ?? ""}</p>
            </div>
          )}

          {/* 배송지 입력 */}
          {v.acceptable && (
            <form action={acceptGiftAction.bind(null, token)} className="mt-5 space-y-3">
              <p className="font-bold">선물 받을 주소를 알려 주세요</p>
              <p className="text-xs text-gray-500">{fmtDateTime(g.expires_at)}까지 입력하지 않으면 선물이 자동으로 취소돼요. 입력한 주소는 보내는 분께 보여 주지 않아요.</p>
              <label className="block">
                <span className="mb-1 block font-semibold">우편번호</span>
                <input name="zipcode" required pattern="\d{5}" maxLength={5} inputMode="numeric" className="input" placeholder="06236" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">주소</span>
                <input name="address1" required maxLength={200} className="input" placeholder="서울 강남구 테헤란로 123" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">상세 주소</span>
                <input name="address2" maxLength={200} className="input" placeholder="101동 1001호" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">공동현관 출입</span>
                <select name="entranceType" className="input">
                  {Object.entries(ENTRANCE_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">출입 방법 메모 <span className="font-normal text-gray-400">(선택)</span></span>
                <input name="entranceNote" maxLength={100} className="input" placeholder="공동현관 비밀번호 등" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">배송 요청사항 <span className="font-normal text-gray-400">(선택)</span></span>
                <input name="requestNote" maxLength={100} className="input" defaultValue="문 앞에 놓아주세요" />
              </label>
              <button className="btn-primary h-12 w-full text-base">이 주소로 선물 받기</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
