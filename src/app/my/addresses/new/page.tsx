import { requireMe, safePath } from "@/lib/auth";
import { EMPTY_ADDRESS } from "@/lib/addresses";
import { AddressFormPage } from "@/components/AddressFormPage";

export const metadata = { title: "배송지 입력 - YangPang" };

export default async function NewAddressPage({ searchParams }: PageProps<"/my/addresses/new">) {
  await requireMe();
  const sp = await searchParams;
  return <AddressFormPage addressId={null} values={EMPTY_ADDRESS} continueUrl={safePath(typeof sp.continue === "string" ? sp.continue : null)} />;
}
