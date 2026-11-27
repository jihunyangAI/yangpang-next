import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="yp-footer mt-16 border-t border-gray-200 bg-white pb-24 text-xs text-gray-500 md:pb-0">
      <div className="container-page py-8">
        <p className="mb-4 text-2xl" aria-label="YangPang">
          <Logo />
        </p>
        <nav className="mb-4 flex flex-wrap gap-x-4 gap-y-2 font-medium text-gray-700">
          <Link href="/about" className="hover:underline">양팡 소개</Link>
          <Link href="/terms" className="hover:underline">이용약관</Link>
          <Link href="/privacy" className="font-bold hover:underline">개인정보처리방침</Link>
          <Link href="/seller" className="hover:underline">입점 안내(셀러센터)</Link>
          <Link href="/cs" className="hover:underline">고객센터</Link>
        </nav>
        <div className="space-y-1 leading-relaxed">
          <p>상호: 양팡 연구소 (가상) · 대표: 가상 대표 · 사업자등록번호: 000-00-00000 (가짜) · 통신판매업 신고: 해당 없음</p>
          <p>주소: 서울특별시 가상구 연구로 1 (가짜 주소) · 고객센터: 010-0000-0000 (가짜 번호)</p>
          <p className="yp-footer-strong pt-2 text-gray-700">
            양팡은 쿠팡형 이커머스 구조를 연구하기 위한 데모 서비스입니다. 실제 상품을 판매하지 않으며, 회원·상품·주문 정보는 모두 생성된 가짜 데이터입니다.
          </p>
          <p className="pt-2">© Yangpang Research Demo</p>
        </div>
      </div>
    </footer>
  );
}
