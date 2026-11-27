import type { AddressFormValues } from "@/lib/addresses";
import { MyNav } from "./MyNav";
import { AddressForm } from "./client/AddressForm";

/** 배송지 추가·수정 화면 */
export function AddressFormPage({ addressId, values, continueUrl }: { addressId: number | null; values: AddressFormValues; continueUrl: string | null }) {
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="addresses" />
        <section className="min-w-0 max-w-lg flex-1 text-sm">
          <h1 className="mb-1 text-2xl font-extrabold tracking-tight">{addressId == null ? "배송지 추가" : "배송지 수정"}</h1>
          <p className="mb-4 text-xs text-gray-500">연구용 데모입니다. 실제 주소 대신 가짜 주소를 입력해 주세요. (예: 서울특별시 가상구 연구로 1)</p>
          <AddressForm addressId={addressId} initial={{ values, errors: {} }} continueUrl={continueUrl} />
        </section>
      </div>
    </main>
  );
}
