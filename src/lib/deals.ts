import "server-only";
import { sql } from "./db";
import { now } from "./clock";
import { BusinessError } from "./flash";
import { dealWindowStart } from "./pricing";
import { DAY } from "./kst";
import { num } from "./format";

/**
 * 오늘의 특가 교체·등록 (Java DealService).
 * 매일 07:00(KST)부터 다음 날 07:00까지. 07:00이 지나 이번 기간 자동 특가가 없으면 20개를 새로 고른다.
 * 고르는 기준: 판매 중·재고 30개 이상인 양팡 물류 위너 오퍼, 별점 4.0 이상. 기간 시작 시각을 씨앗으로 써서 같은 날은 같은 결과.
 */
const DAILY_COUNT = 20;

/** java.util.Random과 같은 수열 (같은 씨앗 → Java 버전과 같은 특가) */
const MULT = BigInt("0x5DEECE66D");
const ADD = BigInt(11);
const MASK = (BigInt(1) << BigInt(48)) - BigInt(1);

class JavaRandom {
  private seed: bigint;
  constructor(seed: number) {
    this.seed = (BigInt(seed) ^ MULT) & MASK;
  }
  private next(bits: number): number {
    this.seed = (this.seed * MULT + ADD) & MASK;
    const r = Number(this.seed >> BigInt(48 - bits));
    return r >= 2 ** (bits - 1) ? r - 2 ** bits : r; // int 부호
  }
  nextInt(bound: number): number {
    if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(this.next(31))) >> BigInt(31));
    let bits: number, val: number;
    do {
      bits = this.next(31);
      val = bits % bound;
    } while (bits - val + (bound - 1) < 0 || bits - val + (bound - 1) >= 2 ** 31);
    return val;
  }
}

/** Collections.shuffle(list, rnd)와 같은 순서 */
function shuffle<T>(list: T[], rnd: JavaRandom) {
  for (let i = list.length; i > 1; i--) {
    const j = rnd.nextInt(i);
    [list[i - 1], list[j]] = [list[j], list[i - 1]];
  }
}

/** @param force 이미 있어도 지금 다시 고른다 (운영자 "지금 교체") */
export async function rotateDealsIfNeeded(force = false): Promise<number> {
  const t = await now();
  const start = dealWindowStart(t);
  if (!force) {
    const exists = await sql`select 1 from deal where source = 'AUTO' and starts_at = ${start} limit 1`;
    if (exists.length > 0) return 0;
  } else {
    // 진행 중인 자동 특가는 지금 끝낸다 (이미 팔린 주문은 그대로)
    await sql`update deal set ends_at = ${t} where source = 'AUTO' and starts_at <= ${t} and ends_at > ${t}`;
  }
  const end = new Date(start.getTime() + DAY);
  const from = force ? t : start;
  const candidates = (
    await sql`select vi.id, vi.sale_price, vi.stock from vendor_item vi
      join item i on i.id = vi.item_id join product p on p.id = i.product_id
      where vi.is_winner and vi.status = 'ON_SALE' and p.status = 'ON_SALE' and vi.stock >= 30
        and vi.delivery_type in ('YANGPANG', 'FRESH') and vi.sale_price >= 3000 and p.rating_avg >= 4.0
      order by vi.id`
  ).map((r) => [r.id as number, r.sale_price as number, r.stock as number]);
  if (candidates.length === 0) return 0;
  const rnd = new JavaRandom(from.getTime());
  shuffle(candidates, rnd);
  let made = 0;
  for (const [id, sale, stock] of candidates.slice(0, Math.min(DAILY_COUNT, candidates.length))) {
    const rate = 0.15 + rnd.nextInt(21) / 100.0; // 15~35% 할인
    const price = Math.max(100, Math.round((sale * (1 - rate)) / 10.0) * 10);
    const qty = Math.min(Math.floor(stock / 2), [10, 20, 30, 50, 100][rnd.nextInt(5)]);
    await sql`insert into deal(vendor_item_id, deal_price, quantity, max_per_order, max_per_member, starts_at, ends_at, source)
      values (${id}, ${price}, ${Math.max(qty, 5)}, 2, 2, ${from}, ${end}, 'AUTO')`;
    made++;
  }
  return made;
}

/** 운영자 등록 특가 (지금부터 오늘 기간 끝까지) */
export async function createManualDeal(vendorItemId: number, dealPrice: number, quantity: number, maxPerOrder: number, maxPerMember: number) {
  const r = (await sql`select sale_price from vendor_item where id = ${vendorItemId} and status = 'ON_SALE'`)[0];
  if (!r) throw new BusinessError("판매 중인 오퍼가 없어요");
  if (dealPrice <= 0 || dealPrice >= r.sale_price) throw new BusinessError(`특가는 현재 판매가(${num(r.sale_price)}원)보다 낮아야 해요`);
  if (quantity < 1 || maxPerOrder < 1 || maxPerMember < 1) throw new BusinessError("수량을 확인해 주세요");
  const t = await now();
  await sql`insert into deal(vendor_item_id, deal_price, quantity, max_per_order, max_per_member, starts_at, ends_at, source)
    values (${vendorItemId}, ${dealPrice}, ${quantity}, ${maxPerOrder}, ${maxPerMember}, ${t}, ${new Date(dealWindowStart(t).getTime() + DAY)}, 'ADMIN')`;
}
