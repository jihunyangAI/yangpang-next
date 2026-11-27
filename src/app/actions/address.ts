"use server";

import { redirect } from "next/navigation";
import { requireMe, safePath } from "@/lib/auth";
import { BusinessError, setFlash } from "@/lib/flash";
import { flashRedirect } from "@/lib/form-action";
import { addAddress, deleteAddress, readAddressForm, setDefaultAddress, updateAddress, validateAddress, type AddressErrors, type AddressFormValues } from "@/lib/addresses";

export type AddressFormState = { values: AddressFormValues; errors: AddressErrors };

/** 배송지 추가·수정 (검증 오류는 같은 화면에 칸별로 보여 준다) */
export async function saveAddressAction(addressId: number | null, _prev: AddressFormState, f: FormData): Promise<AddressFormState> {
  const me = await requireMe();
  const values = readAddressForm(f);
  const errors = validateAddress(values);
  if (Object.keys(errors).length > 0) return { values, errors };
  const back = safePath(f.get("continue") as string | null);
  try {
    if (addressId == null) await addAddress(me.id, values);
    else await updateAddress(me.id, addressId, values);
  } catch (e) {
    if (!(e instanceof BusinessError)) throw e;
    await setFlash(e.message);
    redirect(addressId == null ? "/my/addresses/new" : `/my/addresses/${addressId}/edit`);
  }
  await setFlash(addressId == null ? "배송지를 추가했어요" : "배송지를 수정했어요");
  redirect(addressId == null && back ? back : "/my/addresses");
}

export async function defaultAddressAction(id: number) {
  const me = await requireMe();
  await flashRedirect(() => setDefaultAddress(me.id, id), null, "/my/addresses");
}

export async function deleteAddressAction(id: number) {
  const me = await requireMe();
  await flashRedirect(() => deleteAddress(me.id, id), "배송지를 삭제했어요", "/my/addresses");
}
