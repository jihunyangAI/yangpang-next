import { requireMe } from "@/lib/auth";
import { getAddress, toFormValues } from "@/lib/addresses";
import { failBack } from "@/lib/form-action";
import { AddressFormPage } from "@/components/AddressFormPage";

export const metadata = { title: "배송지 입력 - YangPang" };

export default async function EditAddressPage({ params }: PageProps<"/my/addresses/[id]/edit">) {
  const me = await requireMe();
  const { id } = await params;
  let a;
  try {
    a = await getAddress(me.id, Number(id) || 0);
  } catch (e) {
    return failBack(e, "/my/addresses");
  }
  return <AddressFormPage addressId={a.id} values={toFormValues(a)} continueUrl={null} />;
}
