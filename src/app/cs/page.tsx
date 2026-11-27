import Link from "next/link";
import { getMe } from "@/lib/auth";
import { csCategoryLabel, CS_CATEGORIES, faqs, isCsCategory } from "@/lib/cs";
import { aiEnabled } from "@/lib/ai/client";
import { FaqItem, OpenChatButton } from "@/components/client/CsClient";

export const metadata = { title: "고객센터 - YangPang" };

const SHOWN = CS_CATEGORIES.filter(([k]) => k !== "ETC");

/** 고객센터 (기획서 CS-01) */
export default async function CsHomePage({ searchParams }: PageProps<"/cs">) {
  const sp = await searchParams;
  const category = isCsCategory(sp.category) ? sp.category : null;
  const q = typeof sp.q === "string" ? sp.q : null;
  const [list, me] = await Promise.all([faqs(category, q), getMe()]);
  const link = (c: string | null) => {
    const p = new URLSearchParams();
    if (c) p.set("category", c);
    if (q) p.set("q", q);
    const s = p.toString();
    return "/cs" + (s ? "?" + s : "");
  };
  const ai = aiEnabled();
  return (
    <main className="flex-1">
      <div className="container-page py-6 md:py-8">
        <h1 className="text-xl font-bold md:text-2xl">고객센터</h1>
        <p className="mt-1 text-sm text-gray-500">연구용 가상 쇼핑몰이라 상담원은 운영자 계정이 대신해요. 모든 결제·환불은 모의예요.</p>

        <form action="/cs" method="get" className="mt-4 flex max-w-xl gap-2">
          {category != null && <input type="hidden" name="category" value={category} />}
          <input type="search" name="q" defaultValue={q ?? ""} className="input h-11 flex-1" placeholder="궁금한 내용을 검색해 보세요 (예: 반품비)" aria-label="FAQ 검색" />
          <button className="btn-primary h-11 px-5">검색</button>
        </form>

        {/* 바로가기 */}
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Link href="/my/orders" className="rounded-2xl bg-white p-4 hover:ring-2 hover:ring-brand-200"><p className="text-xl">📦</p><p className="mt-1 font-bold">주문·배송 조회</p></Link>
          <Link href="/my/claims" className="rounded-2xl bg-white p-4 hover:ring-2 hover:ring-brand-200"><p className="text-xl">↩️</p><p className="mt-1 font-bold">취소·반품·교환</p></Link>
          <Link href="/cs/inquiries/new" className="rounded-2xl bg-white p-4 hover:ring-2 hover:ring-brand-200">
            <p className="text-xl">✉️</p><p className="mt-1 font-bold">1:1 문의하기</p><p className="text-xs text-gray-500">로그인 후 · 운영자가 답변</p>
          </Link>
          {ai ? (
            <OpenChatButton />
          ) : (
            <Link href="/cs/inquiries" className="rounded-2xl bg-white p-4 hover:ring-2 hover:ring-brand-200"><p className="text-xl">🗂️</p><p className="mt-1 font-bold">내 문의 내역</p></Link>
          )}
        </div>

        {/* FAQ */}
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">자주 묻는 질문</h2>
          <nav className="no-scrollbar mb-3 flex gap-2 overflow-x-auto text-sm">
            <Link href={link(null)} className={`shrink-0 rounded-full px-4 py-1.5 ${category == null ? "bg-gray-900 text-white" : "bg-white hover:bg-gray-100"}`}>많이 본 질문</Link>
            {SHOWN.map(([k, label]) => (
              <Link key={k} href={link(k)} className={`shrink-0 rounded-full px-4 py-1.5 ${category === k ? "bg-gray-900 text-white" : "bg-white hover:bg-gray-100"}`}>{label}</Link>
            ))}
          </nav>
          {list.length === 0 && (
            <p className="rounded-2xl bg-white py-10 text-center text-sm text-gray-500">
              찾는 질문이 없어요. <Link href="/cs/inquiries/new" className="text-brand-700 underline">1:1 문의</Link>로 물어봐 주세요.
            </p>
          )}
          <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white">
            {list.map((f) => (
              <FaqItem key={f.id} id={f.id} question={f.question} answer={f.answer} categoryLabel={csCategoryLabel(f.category)} />
            ))}
          </div>
        </section>

        {me && (
          <p className="mt-6 text-center text-sm text-gray-500">
            <Link href="/cs/inquiries" className="underline">내 1:1 문의 내역 보기</Link>
          </p>
        )}
      </div>
    </main>
  );
}
