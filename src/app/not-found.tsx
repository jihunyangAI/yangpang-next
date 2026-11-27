import Link from "next/link";

export const metadata = { title: "페이지를 찾을 수 없습니다 - YangPang" };

/** 없는 주소 (Java error/404.html). 회사소개·약관 등 아직 만들지 않은 화면도 여기로 온다 */
export default function NotFound() {
  return (
    <main className="flex-1">
      <div className="container-page py-24 text-center">
        <p className="text-5xl">🐑</p>
        <h1 className="mt-4 text-xl font-bold">아직 준비 중인 페이지예요</h1>
        <p className="mt-2 text-sm text-gray-500">
          양팡은 뼈대부터 차근차근 만들고 있는 연구용 데모입니다.
          <br />이 화면은 다음 단계에서 추가될 예정이에요.
        </p>
        <Link href="/" className="btn-primary mt-6">홈으로</Link>
      </div>
    </main>
  );
}
