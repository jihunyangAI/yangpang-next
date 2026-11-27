import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { addressesOf, ENTRANCE_LABEL } from "@/lib/checkout";
import { REGION_LABEL } from "@/lib/delivery";
import { MyNav } from "@/components/MyNav";
import { defaultAddressAction, deleteAddressAction } from "@/app/actions/address";
import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "배송지 관리 - YangPang" };

/** 배송지 관리 (기획서 MY-08) */
export default async function AddressesPage() {
  const me = await requireMe();
  const addresses = await addressesOf(me.id);
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="addresses" />
        <section className="min-w-0 flex-1 text-sm">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-2xl font-extrabold tracking-tight">배송지 관리</h1>
            <Link href="/my/addresses/new" className="btn-primary">+ 배송지 추가</Link>
          </div>
          <ul className="space-y-3">
            {addresses.map((a) => (
              <li key={a.id} className={`rounded-lg border p-4 ${a.isDefault ? "border-brand-600" : "border-gray-200"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p>
                      <b>{a.recipient}</b>
                      {a.label != null && <span className="ml-1 rounded-md bg-gray-100 px-1.5 text-xs text-gray-600">{a.label}</span>}
                      {a.isDefault && <span className="ml-1 rounded-md bg-brand-100 px-1.5 text-xs font-semibold text-brand-700">기본 배송지</span>}
                      <span className="ml-1 text-xs text-gray-400">{REGION_LABEL[a.region]}</span>
                    </p>
                    <p className="mt-1 text-gray-600">{"(" + a.zipcode + ") " + a.address1 + " " + (a.address2 ?? "")}</p>
                    <p className="text-xs text-gray-500">{a.phone + " · " + ENTRANCE_LABEL[a.entranceType] + (a.requestNote != null ? " · " + a.requestNote : "")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                    <Link href={`/my/addresses/${a.id}/edit`} className="text-brand-700 hover:underline">수정</Link>
                    {!a.isDefault && (
                      <form action={defaultAddressAction.bind(null, a.id)}><button className="text-gray-500 hover:underline">기본으로</button></form>
                    )}
                    <form action={deleteAddressAction.bind(null, a.id)}><button className="text-gray-400 hover:text-sale">삭제</button></form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {addresses.length === 0 && <EmptyState icon="pin" action={{ href: "/my/addresses/new", label: "배송지 추가" }}>등록된 배송지가 없어요</EmptyState>}
        </section>
      </div>
    </main>
  );
}
