/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { now } from "@/lib/clock";
import { setFlash } from "@/lib/flash";
import { failBack } from "@/lib/form-action";
import { policies } from "@/lib/policy";
import { previewSubscription } from "@/lib/subscriptions";
import { addressesOf } from "@/lib/checkout";
import { dayText } from "@/lib/delivery";
import { optionTextWithCondition } from "@/lib/offers";
import { productImage } from "@/lib/catalog";
import { PAYMENT_METHODS } from "@/lib/order-status";
import { num } from "@/lib/format";
import { subscribeAction } from "@/app/actions/subscriptions";
import { NavSelect } from "@/components/client/MyClient";

export const metadata = { title: "정기배송 신청 - YangPang" };

const METHODS = PAYMENT_METHODS.filter(([k]) => k !== "BANK");

/** 정기배송 신청 확인 (기획서 P-10) */
export default async function NewSubscriptionPage({ searchParams }: PageProps<"/subscriptions/new">) {
  const me = await requireMe();
  const sp = await searchParams;
  const vendorItemId = Number(sp.vendorItemId) || 0;
  const quantity = sp.quantity === undefined ? 1 : Number(sp.quantity) || 0;
  const cycle = sp.cycle === undefined ? 2 : Number(sp.cycle) || 0;
  const existing = await sql`select id from subscription where member_id = ${me.id} and vendor_item_id = ${vendorItemId} and status = 'ACTIVE'`;
  if (existing.length > 0) {
    await setFlash("이미 정기배송 중인 상품이에요. 여기서 수량·주기를 바꿀 수 있어요");
    redirect("/my/subscriptions");
  }
  let pv: Awaited<ReturnType<typeof previewSubscription>>;
  try {
    pv = await previewSubscription(me.isPlus, vendorItemId, quantity, cycle);
  } catch (e) {
    return failBack(e);
  }
  const [addresses, p, t, m] = await Promise.all([
    addressesOf(me.id),
    policies(),
    now(),
    sql`select customs_code from member where id = ${me.id}`.then((r) => r[0]),
  ]);
  const vi = pv.offer;
  const base = `/subscriptions/new?vendorItemId=${vi.id}`;
  return (
    <main className="flex-1 py-6 md:py-10">
      <div className="mx-auto w-full max-w-xl px-4 text-sm">
        <h1 className="mb-4 text-2xl font-extrabold tracking-tight">정기배송 신청</h1>
        <form action={subscribeAction} className="space-y-4">
          <input type="hidden" name="vendorItemId" value={vi.id} />

          <section className="card p-5">
            <div className="flex gap-3">
              <img src={productImage(vi.productId, 1, vi.categoryName)} alt="" className="h-16 w-16 rounded-md object-cover" />
              <div className="min-w-0">
                <p className="line-clamp-2 font-semibold">{vi.productName}</p>
                <p className="text-xs text-gray-500">{optionTextWithCondition(vi) ?? "기본"}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block font-semibold">배송 주기</span>
                <NavSelect name="cycle" className="input" value={pv.cycleWeeks} template={`${base}&quantity=${pv.quantity}&cycle={v}`}
                  options={[1, 2, 4].map((w) => [w, w + "주마다"])} />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">한 번에 받을 수량</span>
                <NavSelect name="quantity" className="input" value={pv.quantity} template={`${base}&quantity={v}&cycle=${pv.cycleWeeks}`}
                  options={Array.from({ length: Math.min(vi.maxPerOrder, 10) }, (_, i) => [i + 1, i + 1 + "개"])} />
              </label>
            </div>
            <dl className="mt-4 space-y-1.5 rounded-2xl bg-gray-50 p-4">
              <div className="flex justify-between"><dt className="text-gray-500">상품 금액</dt><dd>{num(pv.amount) + "원"}</dd></div>
              <div className="flex justify-between">
                <dt className="text-gray-500">{"정기배송 할인 " + p.SUBSCRIPTION_DISCOUNT_PERCENT + "%"}</dt>
                <dd className="text-sale">{"-" + num(pv.discount) + "원"}</dd>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-1.5 font-bold">
                <dt>회차마다 결제 (배송비 별도)</dt>
                <dd className="text-brand-700">{num(pv.pay) + "원"}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-gray-500">가격은 회차를 주문하는 날의 판매가로 다시 계산해요. 쿠폰·양팡캐시는 쓰지 않아요.</p>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-extrabold tracking-tight">배송지</h2>
            {addresses.length === 0 && (
              <div className="rounded-lg bg-gray-50 p-4 text-center">
                <p className="text-gray-600">등록된 배송지가 없어요.</p>
                <Link href="/my/addresses/new" className="btn-primary mt-3">배송지 추가하기</Link>
              </div>
            )}
            <div className="space-y-2">
              {addresses.map((a, i) => (
                <label key={a.id} className="flex cursor-pointer gap-3 rounded-lg border border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                  <input type="radio" name="addressId" value={a.id} defaultChecked={i === 0} className="mt-1 accent-brand-600" />
                  <span className="min-w-0">
                    <b>{a.recipient}</b>
                    {a.isDefault && <span className="ml-1 rounded-md bg-brand-100 px-1.5 text-xs text-brand-700">기본</span>}
                    <span className="block text-gray-600">{a.address1 + " " + (a.address2 ?? "")}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          {vi.deliveryType === "GLOBAL" && (
            <section className="card p-5">
              <h2 className="mb-1 font-extrabold tracking-tight">🌏 개인통관고유부호</h2>
              <p className="mb-3 text-xs text-gray-500">양팡직구 상품이라 필요해요. 회차마다 이 번호로 주문해요 (가짜 번호, 형식만 확인).</p>
              <input name="customsCode" required maxLength={15} pattern="[Pp][0-9]{12}" className="input font-mono" placeholder="P123456789012"
                defaultValue={m?.customs_code ?? ""} aria-label="개인통관고유부호" />
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-1 font-extrabold tracking-tight">자동 결제수단 <span className="text-xs font-normal text-gray-400">(모의)</span></h2>
            <p className="mb-3 text-xs text-gray-500">회차마다 이 수단으로 자동 결제했다고 가정해요. 실제로 돈이 나가지 않아요. 무통장입금은 쓸 수 없어요.</p>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map(([k, label], i) => (
                <label key={k} className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                  <input type="radio" name="method" value={k} defaultChecked={i === 0} className="accent-brand-600" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="card p-5 text-xs text-gray-600">
            <ul className="list-disc space-y-1 pl-4">
              <li>
                신청하면 첫 회차를 바로 주문·결제해요. <b>{dayText(pv.firstArrival, t)}</b>쯤 도착하고, 이후에는 <b>{pv.cycleWeeks + "주"}</b>마다 배송 예정일 이틀 전에 자동으로 주문해요.
              </li>
              <li>마이양팡 &gt; 정기배송에서 주기·수량·배송지를 바꾸거나, 한 회차 건너뛰거나, 해지할 수 있어요.</li>
              <li>재고가 없으면 그 회차는 건너뛰고 알려 드려요.</li>
            </ul>
          </section>

          <button className="btn-primary h-12 w-full text-base" disabled={addresses.length === 0}>정기배송 시작하기</button>
        </form>
      </div>
    </main>
  );
}
