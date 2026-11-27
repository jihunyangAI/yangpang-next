import Link from "next/link";
import { sellerCenter } from "@/lib/seller/seller";
import { adProducts } from "@/lib/seller/queries";
import { campaigns, ctr, roas } from "@/lib/ads";
import { adBidAction, adBudgetAction, adKeywordDeleteAction, adKeywordsAction, adStatusAction, createAdAction } from "@/app/actions/seller";
import { num } from "@/lib/format";

export const metadata = { title: "광고 - YangPang 셀러센터" };

/** 검색 키워드 CPC 광고 (모의 과금) */
export default async function SellerAdsPage({ searchParams }: PageProps<"/seller/ads">) {
  const { seller } = await sellerCenter();
  const sp = await searchParams;
  const asked = Number(sp.days);
  const days = asked === 1 || asked === 30 ? asked : 7;
  const [list, products] = await Promise.all([campaigns(seller.id, days), adProducts(seller.id)]);
  return (
    <main>
      <h1 className="mb-1 text-2xl font-extrabold tracking-tight">검색 광고</h1>
      <p className="mb-4 text-xs text-gray-500">
        검색어가 키워드와 <b>똑같을 때</b> 검색 결과 첫 페이지의 1·2번째 칸과 이후 10개마다 한 칸에 AD로 보입니다. 순위는 <b>입찰가 × 품질(양팡 랭킹 점수)</b>, 클릭당 비용은 바로 아래 광고를 이기는 데 필요한 금액 + 10원(입찰가 이하, 최소 100원)입니다. 하루 예산을 다 쓰면 그날은 보이지 않습니다. 연구용 모의 과금이라 실제로 청구되지 않아요.
      </p>

      <details className="mb-5 card p-4" open={list.length === 0}>
        <summary className="cursor-pointer font-bold">새 광고 만들기</summary>
        <form action={createAdAction} className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className="text-xs text-gray-500">광고할 상품 (내가 파는 상품)</span>
            <select name="productId" required className="input mt-1 w-full">
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-gray-500">하루 예산 (원, 1,000 이상)</span>
            <input name="dailyBudget" type="number" min={1000} step={1000} defaultValue={10000} required className="input mt-1 w-full" />
          </label>
          <label className="block md:row-span-2">
            <span className="text-xs text-gray-500">키워드와 입찰가 (한 줄에 하나, &quot;키워드 입찰가&quot;. 입찰가를 빼면 300원)</span>
            <textarea name="keywords" rows={4} required className="input mt-1 w-full" placeholder={"텐트 400\n캠핑 텐트 300"} />
          </label>
          <div>
            <button className="btn-primary h-10 px-6">광고 시작</button>
          </div>
        </form>
      </details>

      <nav className="mb-3 flex gap-1 text-xs">
        <span className="self-center text-gray-500">성과 기간</span>
        {[1, 7, 30].map((d) => (
          <Link key={d} href={`/seller/ads?days=${d}`} className={`rounded-full px-3 py-1.5 ${days === d ? "bg-gray-900 font-semibold text-white" : "bg-white ring-1 ring-gray-200 hover:ring-gray-300"}`}>
            {d === 1 ? "오늘" : "최근 " + d + "일"}
          </Link>
        ))}
      </nav>

      {list.length === 0 && <p className="card px-4 py-10 text-center text-gray-400">아직 광고가 없어요</p>}
      <ul className="space-y-4">
        {list.map((c) => (
          <li key={c.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0">
                <span className={`badge ${c.active ? "bg-fresh/10 text-fresh" : "bg-gray-100 text-gray-500"}`}>{c.active ? "진행 중" : "멈춤"}</span>
                <Link href={`/products/${c.productId}`} className="ml-1 font-bold hover:underline">
                  {c.productName}
                </Link>
              </p>
              <form action={adStatusAction.bind(null, c.id)}>
                <input type="hidden" name="active" value={String(!c.active)} />
                <button className="btn-outline h-8 px-3 text-xs">{c.active ? "멈추기" : "다시 켜기"}</button>
              </form>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
              <span>
                오늘 쓴 금액 <b>{num(c.spentToday)}</b> / <span>{num(c.dailyBudget)}</span>원
              </span>
              {c.spentToday >= c.dailyBudget && <span className="font-bold text-brand-600">오늘 예산 소진</span>}
              <form key={c.dailyBudget} action={adBudgetAction.bind(null, c.id)} className="flex items-center gap-1">
                <input name="dailyBudget" type="number" min={1000} step={1000} defaultValue={c.dailyBudget} className="input h-7 w-28 py-0 text-xs" aria-label="하루 예산" />
                <button className="text-sea-600 hover:underline">예산 변경</button>
              </form>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 rounded bg-gray-50 p-3 text-center text-xs md:grid-cols-6">
              <div>
                <dt className="text-gray-500">노출</dt>
                <dd className="font-bold">{num(c.stat.impressions)}</dd>
              </div>
              <div>
                <dt className="text-gray-500">클릭</dt>
                <dd className="font-bold">{num(c.stat.clicks)}</dd>
              </div>
              <div>
                <dt className="text-gray-500">클릭률</dt>
                <dd className="font-bold">{ctr(c.stat).toFixed(1) + "%"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">광고비</dt>
                <dd className="font-bold">{num(c.stat.cost) + "원"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">전환(주문)</dt>
                <dd className="font-bold">{c.stat.conversions}</dd>
              </div>
              <div>
                <dt className="text-gray-500">광고 매출 / 수익률</dt>
                <dd className="font-bold">{num(c.stat.sales) + "원 · " + num(Math.round(roas(c.stat))) + "%"}</dd>
              </div>
            </dl>
            <table className="mt-3 w-full text-left text-xs">
              <thead className="text-gray-500">
                <tr>
                  <th className="py-1">키워드</th>
                  <th className="py-1">입찰가</th>
                  <th className="py-1 text-right tabular-nums">노출</th>
                  <th className="py-1 text-right tabular-nums">클릭</th>
                  <th className="py-1 text-right tabular-nums">광고비</th>
                  <th className="py-1 text-right tabular-nums">전환</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {c.keywords.map((k) => (
                  <tr key={k.id}>
                    <td className="py-1.5 font-medium">{k.keyword}</td>
                    <td className="py-1.5">
                      <form key={k.bid} action={adBidAction.bind(null, k.id)} className="flex items-center gap-1">
                        <input name="bid" type="number" min={100} max={10000} step={10} defaultValue={k.bid} className="input h-7 w-20 py-0 text-xs" aria-label="입찰가" />
                        <button className="text-sea-600 hover:underline">변경</button>
                      </form>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{num(k.stat.impressions)}</td>
                    <td className="py-1.5 text-right tabular-nums">{num(k.stat.clicks)}</td>
                    <td className="py-1.5 text-right tabular-nums">{num(k.stat.cost)}</td>
                    <td className="py-1.5 text-right tabular-nums">{k.stat.conversions}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      <form action={adKeywordDeleteAction.bind(null, k.id)}>
                        <button className="text-gray-400 hover:text-brand-600" aria-label="키워드 지우기">
                          삭제
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <form action={adKeywordsAction.bind(null, c.id)} className="mt-2 flex gap-2">
              <input name="keywords" required className="input h-8 min-w-0 flex-1 text-xs" placeholder="키워드 추가 (예: 캠핑 의자 250, 접이식 의자 200)" />
              <button className="btn-outline h-8 px-3 text-xs">추가</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
