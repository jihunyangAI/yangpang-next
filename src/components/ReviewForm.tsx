/* eslint-disable @next/next/no-img-element */
import { Fragment } from "react";
import type { SurveyQuestion } from "@/lib/reviews";
import { MyNav } from "./MyNav";

type Review = { id: number; rating: number; headline: string | null; content: string; photo_count: number };

/** 리뷰 쓰기·수정 화면 */
export function ReviewForm({ action, review, orderItemId, productName, optionText, imageUrl, questions, answers }: {
  action: (f: FormData) => Promise<void>;
  review: Review | null;
  orderItemId?: number;
  productName: string;
  optionText: string | null;
  imageUrl: string;
  questions: SurveyQuestion[];
  answers: Record<string, string>;
}) {
  return (
    <main className="flex-1">
      <div className="container-page py-4 md:flex md:gap-10 md:py-8">
        <MyNav active="reviews" />
        <section className="min-w-0 max-w-xl flex-1 text-sm">
          <h1 className="mb-4 text-2xl font-extrabold tracking-tight">{review == null ? "리뷰 쓰기" : "리뷰 수정"}</h1>
          <div className="mb-4 flex items-center gap-3 rounded-lg bg-gray-50 p-3">
            <img src={imageUrl} alt="" className="h-14 w-14 rounded-md object-cover" />
            <div><p>{productName}</p><p className="text-xs text-gray-500">{optionText}</p></div>
          </div>

          <form action={action} className="space-y-5">
            {review == null && <input type="hidden" name="orderItemId" value={orderItemId} />}

            <div>
              <p className="mb-2 font-bold">상품은 만족하셨나요?</p>
              {/* 별점: 오른쪽부터 배치하고 peer로 앞쪽 별까지 색칠 (CSS만 사용) */}
              <div className="flex flex-row-reverse justify-end gap-1 text-3xl">
                {[5, 4, 3, 2, 1].map((s) => (
                  <Fragment key={s}>
                    <input type="radio" name="rating" id={`star${s}`} value={s} className="peer sr-only" defaultChecked={review != null && review.rating === s} required />
                    <label htmlFor={`star${s}`} className="cursor-pointer text-gray-300 peer-checked:text-star hover:text-star" title={`${s}점`}>★</label>
                  </Fragment>
                ))}
              </div>
            </div>

            {questions.map((q) => (
              <div key={q.name}>
                <p className="mb-2 font-semibold">{q.name}</p>
                <div className="flex flex-wrap gap-2">
                  {q.choices.map((c) => (
                    <label key={c} className="flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1.5 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                      <input type="radio" name={"s:" + q.name} value={c} defaultChecked={answers[q.name] === c} className="sr-only" />
                      <span>{c}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            <label className="block">
              <span className="mb-1 block font-bold">한 줄 요약 <span className="font-normal text-gray-400">(선택)</span></span>
              <input name="headline" maxLength={60} className="input" defaultValue={review?.headline ?? ""} />
            </label>
            <label className="block">
              <span className="mb-1 block font-bold">자세한 리뷰</span>
              <textarea name="content" rows={6} minLength={10} maxLength={2000} required className="input" placeholder="10자 이상 써 주세요. 사용해 보니 어땠나요?" defaultValue={review?.content ?? ""} />
            </label>
            <label className="block">
              <span className="mb-1 block font-bold">사진 <span className="font-normal text-gray-400">(연구용 데모라 실제 업로드 대신 가짜 사진이 붙어요)</span></span>
              <select name="photoCount" className="input w-40" defaultValue={review?.photo_count ?? 0}>
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>{n === 0 ? "사진 없음" : `가짜 사진 ${n}장`}</option>
                ))}
              </select>
            </label>

            {review == null && <p className="text-xs text-gray-500">배송완료 상품에 리뷰를 쓰면 구매확정이 함께 처리돼요.</p>}
            <button className="btn-primary h-12 w-full text-base">{review == null ? "등록하기" : "수정하기"}</button>
          </form>
        </section>
      </div>
    </main>
  );
}
