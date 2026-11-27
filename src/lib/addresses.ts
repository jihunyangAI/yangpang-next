import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { resolveRegion } from "./gifts";

/** 배송지 관리 (Java AddressService + AddressForm 검증) */
export const MAX_ADDRESSES = 10;
export const ENTRANCE_TYPES = ["FREE", "PASSWORD", "CALL", "ETC"] as const;

export type AddressFormValues = {
  label: string; recipient: string; phone: string; zipcode: string; address1: string; address2: string;
  entranceType: string; entranceNote: string; requestNote: string; makeDefault: boolean;
};
export type AddressErrors = Partial<Record<keyof AddressFormValues, string>>;

export const EMPTY_ADDRESS: AddressFormValues = {
  label: "", recipient: "", phone: "", zipcode: "", address1: "", address2: "",
  entranceType: "FREE", entranceNote: "", requestNote: "문 앞에 놓아주세요", makeDefault: false,
};

export function readAddressForm(f: FormData): AddressFormValues {
  const s = (k: string) => (f.get(k) == null ? "" : String(f.get(k)));
  const et = s("entranceType");
  return {
    label: s("label"), recipient: s("recipient"), phone: s("phone"), zipcode: s("zipcode"), address1: s("address1"), address2: s("address2"),
    entranceType: (ENTRANCE_TYPES as readonly string[]).includes(et) ? et : "FREE",
    entranceNote: s("entranceNote"), requestNote: s("requestNote"),
    makeDefault: f.get("makeDefault") === "true" || f.get("makeDefault") === "on",
  };
}

/** 검증 (Bean Validation 문구 그대로) */
export function validateAddress(v: AddressFormValues): AddressErrors {
  const e: AddressErrors = {};
  const blank = (x: string) => x.trim() === "";
  if (v.label.length > 30) e.label = "30자 이하로 입력해 주세요";
  if (blank(v.recipient)) e.recipient = "받는 분 이름을 입력해 주세요";
  else if (v.recipient.length > 50) e.recipient = "50자 이하로 입력해 주세요";
  if (blank(v.phone)) e.phone = "연락처를 입력해 주세요";
  else if (!/^01\d-?\d{3,4}-?\d{4}$/.test(v.phone)) e.phone = "휴대폰 번호 형식이 올바르지 않습니다";
  if (blank(v.zipcode)) e.zipcode = "우편번호를 입력해 주세요";
  else if (!/^\d{5}$/.test(v.zipcode)) e.zipcode = "우편번호는 숫자 5자리입니다";
  if (blank(v.address1)) e.address1 = "주소를 입력해 주세요";
  else if (v.address1.length > 200) e.address1 = "200자 이하로 입력해 주세요";
  if (v.address2.length > 200) e.address2 = "200자 이하로 입력해 주세요";
  if (v.entranceNote.length > 100) e.entranceNote = "100자 이하로 입력해 주세요";
  if (v.requestNote.length > 100) e.requestNote = "100자 이하로 입력해 주세요";
  return e;
}

const blankToNull = (s: string) => (s == null || s.trim() === "" ? null : s.trim());

function fields(v: AddressFormValues) {
  const digits = v.phone.replace(/\D/g, "");
  const phone = digits.length === 11 ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : v.phone;
  return {
    label: blankToNull(v.label), recipient: v.recipient.trim(), phone, zipcode: v.zipcode, address1: v.address1.trim(),
    address2: blankToNull(v.address2), region: resolveRegion(v.address1.trim()), entrance_type: v.entranceType,
    entrance_note: blankToNull(v.entranceNote), request_note: blankToNull(v.requestNote),
  };
}

export async function getAddress(memberId: number, id: number) {
  const a = (await sql`select * from address where id = ${id} and member_id = ${memberId}`)[0];
  if (!a) throw new BusinessError("배송지를 찾을 수 없습니다");
  return a;
}

export function toFormValues(a: Record<string, unknown>): AddressFormValues {
  const s = (x: unknown) => (x == null ? "" : String(x));
  return {
    label: s(a.label), recipient: s(a.recipient), phone: s(a.phone), zipcode: s(a.zipcode), address1: s(a.address1), address2: s(a.address2),
    entranceType: s(a.entrance_type) || "FREE", entranceNote: s(a.entrance_note), requestNote: s(a.request_note), makeDefault: a.is_default === true,
  };
}

export async function addAddress(memberId: number, v: AddressFormValues) {
  await sql.begin(async (tx) => {
    const existing = await tx`select id from address where member_id = ${memberId} for update`;
    if (existing.length >= MAX_ADDRESSES) throw new BusinessError(`배송지는 ${MAX_ADDRESSES}개까지 등록할 수 있습니다`);
    const isDefault = v.makeDefault || existing.length === 0; // 첫 배송지는 자동으로 기본
    if (isDefault) await tx`update address set is_default = false where member_id = ${memberId}`;
    const f = fields(v);
    await tx`insert into address(member_id, label, recipient, phone, zipcode, address1, address2, region, entrance_type, entrance_note, request_note, is_default, created_at)
      values (${memberId}, ${f.label}, ${f.recipient}, ${f.phone}, ${f.zipcode}, ${f.address1}, ${f.address2}, ${f.region}, ${f.entrance_type},
              ${f.entrance_note}, ${f.request_note}, ${isDefault}, ${await now()})`;
  });
}

export async function updateAddress(memberId: number, id: number, v: AddressFormValues) {
  await getAddress(memberId, id);
  const f = fields(v);
  await sql`update address set label = ${f.label}, recipient = ${f.recipient}, phone = ${f.phone}, zipcode = ${f.zipcode}, address1 = ${f.address1},
    address2 = ${f.address2}, region = ${f.region}, entrance_type = ${f.entrance_type}, entrance_note = ${f.entrance_note}, request_note = ${f.request_note}
    where id = ${id}`;
  if (v.makeDefault) await setDefaultAddress(memberId, id);
}

export async function setDefaultAddress(memberId: number, id: number) {
  await getAddress(memberId, id);
  await sql`update address set is_default = (id = ${id}) where member_id = ${memberId}`;
}

/** 기본 배송지를 지우면 가장 오래된 배송지가 기본이 된다 */
export async function deleteAddress(memberId: number, id: number) {
  const a = await getAddress(memberId, id);
  await sql.begin(async (tx) => {
    await tx`delete from address where id = ${id}`;
    if (a.is_default) {
      await tx`update address set is_default = true where id = (select id from address where member_id = ${memberId} order by is_default desc, id asc limit 1)`;
    }
  });
}
