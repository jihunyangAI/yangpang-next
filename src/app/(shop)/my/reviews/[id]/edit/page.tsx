import { notFound } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { productImage } from "@/lib/catalog";
import { myReview, readSurvey, surveyQuestions } from "@/lib/my-reviews";
import { ReviewForm } from "@/components/ReviewForm";
import { editReviewAction } from "@/app/actions/reviews";

export const metadata = { title: "리뷰 쓰기 - YangPang" };

export default async function EditReviewPage({ params }: PageProps<"/my/reviews/[id]/edit">) {
  const me = await requireMe();
  const { id } = await params;
  const r = await myReview(me.id, Number(id) || 0);
  if (!r) notFound();
  const p = (await sql`select p.id, p.name, c.name category_name from product p join category c on c.id = p.category_id where p.id = ${r.product_id}`)[0];
  if (!p) notFound();
  return (
    <ReviewForm
      action={editReviewAction.bind(null, r.id)}
      review={{ id: r.id, rating: r.rating, headline: r.headline, content: r.content, photo_count: r.photo_count }}
      productName={p.name}
      optionText={r.option_text}
      imageUrl={productImage(p.id, 1, p.category_name)}
      questions={await surveyQuestions(p.id)}
      answers={readSurvey(r.survey)}
    />
  );
}
