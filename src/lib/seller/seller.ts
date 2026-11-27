import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { sql } from "../db";
import { requireMe, type Me } from "../auth";
import { BusinessError } from "../flash";
import { failBack } from "../form-action";

/** 판매자 입점 신청·승인과 판매자 계정 연결 (Java SellerService, 기획서 5.15) */
export const SELLER_TYPE_LABEL: Record<string, string> = { DIRECT: "양팡 직매입", FULFILLMENT: "판매자양팡", MARKETPLACE: "판매자배송" };

export type Seller = {
  id: number;
  name: string;
  sellerType: string;
  sellerTypeLabel: string;
  businessNo: string;
  ceoName: string;
  businessAddress: string;
  csPhone: string;
  shippingFee: number;
  freeShippingThreshold: number | null;
  score: number;
  status: string;
  createdAt: Date;
  active: boolean;
  /** 판매 정지 중 (셀러센터는 볼 수 있지만 판매·광고는 멈춤) */
  suspended: boolean;
  /** 입점 승인된 판매자 (판매 중 또는 판매 정지 중) */
  operating: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toSeller(r: any): Seller {
  return {
    id: r.id,
    name: r.name,
    sellerType: r.seller_type,
    sellerTypeLabel: SELLER_TYPE_LABEL[r.seller_type] ?? r.seller_type,
    businessNo: r.business_no,
    ceoName: r.ceo_name,
    businessAddress: r.business_address,
    csPhone: r.cs_phone,
    shippingFee: r.shipping_fee,
    freeShippingThreshold: r.free_shipping_threshold,
    score: r.score,
    status: r.status,
    createdAt: r.created_at,
    active: r.status === "ACTIVE",
    suspended: r.status === "SUSPENDED",
    operating: r.status === "ACTIVE" || r.status === "SUSPENDED",
  };
}

/** 이 회원이 담당하는 판매자 (요청 하나 안에서는 한 번만 읽는다) */
export const sellerOf = cache(async (memberId: number): Promise<Seller | null> => {
  const r = (await sql`select s.* from seller_member sm join seller s on s.id = sm.seller_id where sm.member_id = ${memberId} order by sm.seller_id limit 1`)[0];
  return r ? toSeller(r) : null;
});

/** 승인된 판매자 (셀러센터 접근용). 없거나 심사중이면 업무 예외 */
export async function activeSellerOf(memberId: number): Promise<Seller> {
  const s = await sellerOf(memberId);
  if (!s) throw new BusinessError("판매자 계정이 아니에요");
  if (!s.operating) throw new BusinessError("입점 심사 중이에요");
  return s;
}

/** 판매 정지 중이면 판매·광고 변경을 막는다 */
export function requireSelling(s: Seller) {
  if (s.suspended) throw new BusinessError("판매 정지 중이라 판매 정보를 바꿀 수 없어요. 셀러센터 홈에서 제재 사유를 확인해 주세요");
}

/**
 * 셀러센터 화면 공통 확인 (Java: /seller/** hasRole SELLER + activeSellerOf).
 * 로그인 안 했으면 로그인 화면, 판매자 역할이 아니면 셀러센터 홈(입점 신청·심사 안내), 심사 중이면 토스트 후 이전 화면.
 */
export async function sellerCenter(): Promise<{ me: Me; seller: Seller }> {
  const me = await requireMe();
  if (!me.isSeller) redirect("/seller");
  try {
    return { me, seller: await activeSellerOf(me.id) };
  } catch (e) {
    return failBack(e, "/seller");
  }
}

/** 입점 신청: 판매자(심사중, 판매자배송) 생성 + 신청한 회원을 담당자로 연결 */
export async function applySeller(
  memberId: number,
  v: { name: string; businessNo: string; ceoName: string; address: string; csPhone: string; shippingFee: number; freeThreshold: number | null },
) {
  if (!v.name.trim() || !v.ceoName.trim() || !v.address.trim() || !v.csPhone.trim()) throw new BusinessError("모든 항목을 입력해 주세요");
  if (await sellerOf(memberId)) throw new BusinessError("이미 판매자 계정이 있거나 신청 중이에요");
  if (!/^\d{3}-\d{2}-\d{5}$/.test(v.businessNo)) throw new BusinessError("사업자등록번호 형식은 000-00-00000 이에요 (가짜 번호)");
  if (v.shippingFee < 0 || v.shippingFee > 20_000) throw new BusinessError("배송비는 0~20,000원이에요");
  await sql.begin(async (tx) => {
    const s = (await tx`insert into seller(name, seller_type, business_no, ceo_name, business_address, cs_phone, shipping_fee, free_shipping_threshold, score, status, created_at)
      values (${v.name.trim()}, 'MARKETPLACE', ${v.businessNo}, ${v.ceoName.trim()}, ${v.address.trim()}, ${v.csPhone.trim()}, ${v.shippingFee}, ${v.freeThreshold}, 90, 'PENDING', now())
      returning id`)[0];
    await tx`insert into seller_member(seller_id, member_id) values (${s.id}, ${memberId})`;
  });
}

/** 판매자에게는 수령인 이름 일부만 보여준다 */
export function maskName(name: string | null): string | null {
  if (name == null || name.length < 2) return name;
  return name[0] + "*".repeat(name.length - 2) + name[name.length - 1];
}
