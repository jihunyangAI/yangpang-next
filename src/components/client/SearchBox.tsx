"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "./Toast";

type Suggest =
  | { kind: "empty"; loggedIn: boolean; recent: string[]; popular: { keyword: string; rising: boolean }[] }
  | { kind: "typing"; q: string; names: string[]; categories: { id: number; path: string }[] };

const searchIcon = (
  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
const micIcon = (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
const cameraIcon = (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

/** 검색창 (PC·모바일). 입력 전: 최근·인기 검색어 / 입력 중: 상품명·카테고리 제안 / 음성 검색 */
export function SearchBox({ mobile, roots }: { mobile?: boolean; roots?: { id: number; name: string }[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [suggest, setSuggest] = useState<Suggest | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const seq = useRef(0);

  useEffect(() => setQ(params.get("q") ?? ""), [params]);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setVoiceOk(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  // 바깥을 누르거나 Esc를 누르면 닫기
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (formRef.current && !formRef.current.contains(e.target as Node)) setSuggest(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setSuggest(null);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  async function load(text: string) {
    const my = ++seq.current;
    const res = await fetch("/search/suggest?q=" + encodeURIComponent(text));
    if (!res.ok || my !== seq.current) return;
    setSuggest(await res.json());
  }

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function onInput(text: string) {
    setQ(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => load(text), 200);
  }

  async function recentAction(body: Record<string, string>) {
    const res = await fetch("/search/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) setSuggest(await res.json());
  }

  function voice() {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = "ko-KR";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      text = text.trim();
      setQ(text);
      if (e.results[e.results.length - 1].isFinal && text) router.push("/search?q=" + encodeURIComponent(text));
    };
    rec.onerror = (e) => toast(e.error === "not-allowed" ? "마이크 사용을 허용해야 음성으로 검색할 수 있어요" : "음성을 알아듣지 못했어요. 다시 말해 주세요");
    rec.onend = () => setListening(false);
    rec.start();
  }

  const dropdown = suggest && (
    <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-lg">
      {suggest.kind === "empty" ? (
        <div className="grid gap-4 p-4 text-sm md:grid-cols-2">
          {suggest.loggedIn && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="font-bold">최근 검색어</p>
                {suggest.recent.length > 0 && (
                  <button type="button" className="text-xs text-gray-400 hover:text-gray-700" onClick={() => recentAction({ action: "clear" })}>
                    전체 삭제
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {suggest.recent.map((k) => (
                  <li key={k} className="flex items-center justify-between">
                    <Link href={"/search?q=" + encodeURIComponent(k)} className="truncate hover:text-brand-700" onClick={() => setSuggest(null)}>
                      {k}
                    </Link>
                    <button type="button" className="px-1 text-gray-300 hover:text-gray-600" aria-label="삭제" onClick={() => recentAction({ action: "delete", keyword: k })}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              {suggest.recent.length === 0 && <p className="text-xs text-gray-400">최근 검색어가 없어요</p>}
            </div>
          )}
          <div>
            <p className="mb-2 font-bold">
              인기 검색어 <span className="text-xs font-normal text-gray-400">최근 7일</span>
            </p>
            <ol className="space-y-1">
              {suggest.popular.map((p, i) => (
                <li key={p.keyword} className="flex items-center gap-2">
                  <span className={`w-4 text-right font-bold ${i < 3 ? "text-brand-700" : "text-gray-400"}`}>{i + 1}</span>
                  <Link href={"/search?q=" + encodeURIComponent(p.keyword)} className="truncate hover:text-brand-700" onClick={() => setSuggest(null)}>
                    {p.keyword}
                  </Link>
                  {p.rising && <span className="text-[10px] font-bold text-sale">급상승</span>}
                </li>
              ))}
            </ol>
            {suggest.popular.length === 0 && <p className="text-xs text-gray-400">아직 집계된 검색어가 없어요</p>}
          </div>
        </div>
      ) : (
        <div className="py-2 text-sm">
          {suggest.categories.map((c) => (
            <Link key={c.id} href={`/category/${c.id}`} className="flex items-center gap-2 px-4 py-2 hover:bg-gray-50" onClick={() => setSuggest(null)}>
              <span className="badge bg-gray-100 text-gray-500">카테고리</span>
              <span>{c.path}</span>
            </Link>
          ))}
          {suggest.names.map((n, i) => (
            <Link key={i} href={"/search?q=" + encodeURIComponent(n)} className="block truncate px-4 py-2 hover:bg-gray-50" onClick={() => setSuggest(null)}>
              {n}
            </Link>
          ))}
          <Link href={"/search?q=" + encodeURIComponent(suggest.q)} className="block px-4 py-2 text-brand-700 hover:bg-gray-50" onClick={() => setSuggest(null)}>
            &apos;{suggest.q}&apos; 검색하기
          </Link>
        </div>
      )}
    </div>
  );

  const onSubmit = () => setSuggest(null);

  if (mobile) {
    return (
      <form ref={formRef} action="/search" method="get" role="search" onSubmit={onSubmit}
        className="relative flex h-11 items-center gap-2 rounded-full border border-gray-200 bg-white px-4 focus-within:border-brand-500">
        <span className="shrink-0 text-sea-600">{searchIcon}</span>
        <input type="search" name="q" value={q} placeholder={listening ? "듣고 있어요... 찾을 상품을 말해 주세요" : "무엇을 찾으세요?"} aria-label="상품 검색"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" autoComplete="off"
          onChange={(e) => onInput(e.target.value)} onFocus={() => load(q)} />
        {voiceOk && (
          <button type="button" onClick={voice} className={`shrink-0 ${listening ? "animate-pulse text-brand-600" : "text-gray-500"}`} aria-label="음성으로 검색">
            {micIcon}
          </button>
        )}
        <Link href="/search/image" className="shrink-0 text-gray-500" aria-label="이미지로 찾기">
          {cameraIcon}
        </Link>
        {dropdown}
      </form>
    );
  }

  return (
    <form ref={formRef} action="/search" method="get" role="search" onSubmit={onSubmit}
      className="relative order-last hidden h-11 flex-1 items-center rounded-full border border-gray-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100 md:order-none md:flex">
      <select name="categoryId" aria-label="검색 카테고리" defaultValue={params.get("categoryId") ?? ""}
        className="h-full rounded-l-full border-r border-gray-200 bg-transparent pl-4 pr-2 text-xs text-gray-600 outline-none">
        <option value="">전체</option>
        {roots?.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <input type="search" name="q" value={q} placeholder={listening ? "듣고 있어요... 찾을 상품을 말해 주세요" : "무엇을 찾으세요?"} aria-label="상품 검색"
        className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm outline-none" autoComplete="off"
        onChange={(e) => onInput(e.target.value)} onFocus={() => load(q)} />
      {voiceOk && (
        <button type="button" onClick={voice} title="음성으로 검색" aria-label="음성으로 검색"
          className={`mr-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100 hover:text-gray-900 ${listening ? "animate-pulse text-brand-600" : "text-gray-500"}`}>
          {micIcon}
        </button>
      )}
      <Link href="/search/image" className="mr-1 flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900" aria-label="이미지로 찾기" title="이미지로 찾기">
        {cameraIcon}
      </Link>
      <button type="submit" className="mr-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700" aria-label="검색">
        {searchIcon}
      </button>
      {dropdown}
    </form>
  );
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (e: { results: { isFinal: boolean; [i: number]: { transcript: string } }[] & { length: number } }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start: () => void;
};
