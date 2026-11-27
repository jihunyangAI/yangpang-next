"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { chatAction } from "@/app/actions/chat";

type Turn = { role: "user" | "assistant" | "error"; html: string };
type Plain = { role: "user" | "assistant"; text: string };
type Saved = { turns: Turn[]; plain: Plain[] };

const KEY = "yp_chat";
const MAX_QUESTIONS = 30;

function load(): Saved {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (v && Array.isArray(v.turns) && Array.isArray(v.plain)) return v;
  } catch {}
  return { turns: [], plain: [] };
}

function save(s: Saved) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

/** 화면 오른쪽 아래 떠 있는 쇼핑 도우미 (AI가 켜져 있을 때만 레이아웃에 들어간다). 대화는 이 탭이 닫힐 때까지 기억 */
export function ChatWidget() {
  const [state, setState] = useState<Saved | null>(null);
  const [pending, start] = useTransition();
  const log = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const l = log.current;
    if (l) l.scrollTop = l.scrollHeight;
  }, [state]);

  function onToggle(e: React.SyntheticEvent<HTMLDetailsElement>) {
    if (e.currentTarget.open && state == null) setState(load());
  }

  function reset() {
    const s = { turns: [], plain: [] };
    save(s);
    setState(s);
  }

  function send(f: FormData) {
    const message = String(f.get("message") ?? "");
    const cur = state ?? load();
    start(async () => {
      try {
        const r = await chatAction(cur.plain, message);
        // 답을 받은 질문만 대화에 남긴다 (오류 말풍선은 이번 화면에만 보여 준다)
        const answered = r.plain.length > 0;
        save({ turns: answered ? [...cur.turns, ...r.turns] : cur.turns, plain: [...cur.plain, ...r.plain] });
        setState({ turns: [...cur.turns, ...r.turns], plain: [...cur.plain, ...r.plain] });
      } catch {
        setState({ ...cur, turns: [...cur.turns, { role: "error", html: "지금은 답할 수 없어요. 잠시 뒤 다시 시도해 주세요" }] });
      }
      form.current?.reset();
    });
  }

  return (
    <details id="chat-widget" className="group fixed bottom-24 right-4 z-40 md:bottom-6 md:right-6" onToggle={onToggle}>
      <summary
        className="ml-auto flex h-14 w-14 cursor-pointer list-none items-center justify-center rounded-full bg-violet-700 text-white shadow-lg hover:bg-violet-800 [&::-webkit-details-marker]:hidden"
        aria-label="쇼핑 도우미 열기"
      >
        <svg className="h-6 w-6 group-open:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 5h16v11H9l-5 4z" />
          <path d="M8 10h.01M12 10h.01M16 10h.01" />
        </svg>
        <span className="hidden text-2xl leading-none group-open:block" aria-hidden="true">×</span>
      </summary>
      <div className="absolute bottom-16 right-0 flex h-[70vh] max-h-[560px] w-[min(92vw,380px)] flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
          <p className="font-bold">✨ 쇼핑 도우미</p>
          <button type="button" className="text-xs text-gray-500 hover:text-gray-900" onClick={reset}>새 대화</button>
        </div>
        <div ref={log} className="flex-1 space-y-2 overflow-y-auto p-3">
          {state == null ? (
            <p className="text-xs text-gray-400">불러오는 중...</p>
          ) : (
            <>
              <div className="rounded-2xl bg-violet-50 px-3 py-2 text-xs text-violet-900">
                안녕하세요! 양팡 쇼핑 도우미예요. 상품 찾기, 배송·반품 규칙, 내 주문 상태를 물어보세요.
                <span className="block text-violet-700/70">{`Claude가 답해요 · 틀릴 수 있어요 · 연구용 가짜 데이터 · 대화당 질문 ${MAX_QUESTIONS}개`}</span>
              </div>
              {state.turns.map((t, i) => (
                <div key={i} className={`flex ${t.role === "user" ? "justify-end" : ""}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${t.role === "user" ? "bg-brand-600 text-white" : t.role === "error" ? "bg-rose-50 text-rose-700" : "bg-gray-100 text-gray-900"}`}
                    // html은 서버에서 이스케이프한 뒤 양팡 안쪽 링크만 살린 값
                    dangerouslySetInnerHTML={{ __html: t.html }}
                  />
                </div>
              ))}
            </>
          )}
        </div>
        <form ref={form} action={send} className="flex gap-2 border-t border-gray-100 p-3">
          <input name="message" required maxLength={500} autoComplete="off" className="input h-10 min-w-0 flex-1 text-sm" placeholder="예: 2만원 이하 요가매트 추천해 줘" aria-label="질문" />
          <button className="btn-primary h-10 shrink-0 px-4 text-sm" disabled={pending}>보내기</button>
        </form>
        {pending && <p className="px-3 pb-2 text-xs text-gray-400">답을 만드는 중...</p>}
      </div>
    </details>
  );
}
