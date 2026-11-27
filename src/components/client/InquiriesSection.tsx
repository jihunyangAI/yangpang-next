"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAction } from "./useAction";
import { askInquiryAction, deleteInquiryAction, loadInquiries } from "@/app/actions/shop";
import { fmtDate } from "@/lib/kst";

type Data = Awaited<ReturnType<typeof loadInquiries>>;
const TYPES = [
  ["PRODUCT", "상품"],
  ["DELIVERY", "배송"],
  ["RETURN", "반품·교환"],
  ["ETC", "기타"],
] as const;
const typeLabel = (t: string) => TYPES.find(([k]) => k === t)?.[1] ?? t;

/** 상품 상세의 상품문의 영역 (화면에 보이면 불러옴) */
export function InquiriesSection({ productId }: { productId: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { exec, back } = useAction();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setVisible(true));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (visible) loadInquiries(productId, page).then(setData);
  }, [visible, productId, page]);

  if (!data) return <div ref={box}><p className="py-8 text-center text-sm text-gray-400">상품문의를 불러오는 중...</p></div>;
  return (
    <section id="inquiries-section" className="text-sm">
      {notice && <p className="mb-3 rounded bg-brand-50 px-3 py-2 text-brand-700">{notice}</p>}
      <details className="mb-4 rounded-lg border border-gray-200">
        <summary className="cursor-pointer px-4 py-3 font-semibold">문의하기</summary>
        <div className="border-t border-gray-100 p-4">
          {!data.loggedIn ? (
            <p className="text-gray-500">
              문의는 <Link href={"/login?continue=" + encodeURIComponent(`/products/${productId}`)} className="text-brand-700 underline">로그인</Link> 후 남길 수 있어요.
            </p>
          ) : (
            <form className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const form = e.currentTarget;
                exec(() => askInquiryAction(productId, String(f.get("type")), String(f.get("content") ?? ""), f.get("secret") != null, back()), () => {
                  form.reset();
                  setNotice("문의를 남겼어요. 답변이 달리면 여기에서 볼 수 있어요");
                  setPage(1);
                  loadInquiries(productId, 1).then(setData);
                });
              }}>
              <div className="flex flex-wrap gap-2">
                {TYPES.map(([k, l], i) => (
                  <label key={k} className="flex items-center gap-1">
                    <input type="radio" name="type" value={k} defaultChecked={i === 0} className="accent-brand-600" /> <span>{l}</span>
                  </label>
                ))}
              </div>
              <textarea name="content" rows={3} maxLength={1000} required className="input" placeholder="상품에 대해 궁금한 점을 남겨 주세요 (5자 이상)"></textarea>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1 text-gray-600"><input type="checkbox" name="secret" value="true" className="accent-brand-600" /> 비밀글</label>
                <button className="btn-primary">등록</button>
              </div>
            </form>
          )}
        </div>
      </details>

      <ul className="divide-y divide-gray-100">
        {data.items.map((q) => (
          <li key={q.id} className="py-4">
            <p className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span className={`badge ${q.answer != null ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-500"}`}>{q.answer != null ? "답변완료" : "답변대기"}</span>
              <span>[{typeLabel(q.type)}]</span>
              <span>{q.writer}</span>
              <span>{fmtDate(q.createdAt)}</span>
              {q.secret && <span>🔒 비밀글</span>}
            </p>
            {q.visible ? (
              <>
                <p className="mt-1.5 whitespace-pre-line">Q. {q.content}</p>
                {q.answer != null && (
                  <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-3 text-gray-700">{(q.answeredBySeller ? "판매자 답변 · " : "양팡 답변 · ") + q.answer}</p>
                )}
                {data.viewerId != null && data.viewerId === q.memberId && q.answer == null && (
                  <button type="button" className="mt-1 text-xs text-gray-400 hover:text-sale"
                    onClick={() => exec(() => deleteInquiryAction(q.id, back()), () => loadInquiries(productId, page).then(setData))}>
                    삭제
                  </button>
                )}
              </>
            ) : (
              <p className="mt-1.5 text-gray-400">비밀글입니다.</p>
            )}
          </li>
        ))}
      </ul>
      {data.items.length === 0 && <p className="py-6 text-center text-gray-500">아직 문의가 없어요</p>}
      {data.totalPages > 1 && (
        <nav className="mt-3 flex justify-center gap-1">
          {Array.from({ length: Math.min(10, data.totalPages) }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" onClick={() => setPage(n)} className={`min-w-8 rounded px-2 py-1 ${n === page ? "bg-gray-900 text-white" : "hover:bg-gray-100"}`}>
              {n}
            </button>
          ))}
        </nav>
      )}
    </section>
  );
}
