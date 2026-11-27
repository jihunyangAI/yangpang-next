import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export const metadata = { title: "페이지를 찾을 수 없습니다 - YangPang" };

/**
 * 없는 주소 (Java error/404.html, 쇼핑 화면 틀 안에 보인다).
 * 루트에 있어서 (shop) 틀이 안 씌워지므로 머리말·꼬리말을 직접 붙인다.
 */
export default function NotFound() {
  return (
    <>
      <Header />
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
      <Footer />
    </>
  );
}
