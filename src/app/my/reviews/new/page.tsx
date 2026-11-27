import { notFound } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { myOrderItem, surveyQuestions } from "@/lib/my-reviews";
import { ReviewForm } from "@/components/ReviewForm";
import { writeReviewAction } from "@/app/actions/reviews";

export const metadata = { title: "리뷰 쓰기 - YangPang" };

export default async function NewReviewPage({ searchParams }: PageProps<"/my/reviews/new">) {
  const me = await requireMe();
  const sp = await searchParams;
  const item = await myOrderItem(me.id, Number(sp.orderItem) || 0);
  if (!item) notFound();
  return (
    <ReviewForm
      action={writeReviewAction}
      review={null}
      orderItemId={item.id}
      productName={item.product_name}
      optionText={item.option_text}
      imageUrl={item.image_url ?? ""}
      questions={await surveyQuestions(item.product_id)}
      answers={{}}
    />
  );
}
