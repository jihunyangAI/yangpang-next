import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { BusinessError } from "../flash";
import { invalidateCategories } from "../categories";
import { invalidatePolicies } from "../policy";
import { invalidateSearchVocab } from "../catalog";
import { benefitText } from "../coupons";
import { addDays, kstDate } from "../kst";
import { ORDER_STATUS_LABEL } from "../order-status";

/**
 * 관리자 운영 화면 (2부): 카테고리(CatalogAdminService), 쿠폰, 특가 목록, 운영 기준값(PolicyService),
 * 검색 동의어, 시뮬레이터 현황, 광고 현황(AdminReportController.ads), 보낸 메일함(MockEmailController.outbox)
 */

const blank = (s: string | null | undefined) => s == null || s.trim() === "";

// ---------------------------------------------------------------- 카테고리

export async function addCategory(parentId: number | null, name: string) {
  if (blank(name)) throw new BusinessError("카테고리 이름을 입력해 주세요");
  await sql.begin(async (tx) => {
    let depth = 1;
    if (parentId != null) {
      const parent = (await tx`select depth from category where id = ${parentId}`)[0];
      if (!parent) throw new BusinessError("상위 카테고리가 없습니다");
      if (parent.depth >= 4) throw new BusinessError("카테고리는 4단계까지 만들 수 있습니다");
      if ((await tx`select 1 from product where category_id = ${parentId} limit 1`).length > 0) {
        throw new BusinessError("상품이 등록된 카테고리 아래에는 하위 카테고리를 만들 수 없습니다");
      }
      depth = parent.depth + 1;
    }
    const sort = (parentId == null
      ? await tx`select count(*)::int n from category where parent_id is null`
      : await tx`select count(*)::int n from category where parent_id = ${parentId}`)[0].n as number;
    await tx`insert into category(parent_id, name, depth, sort_order) values (${parentId}, ${name.trim()}, ${depth}, ${sort})`;
  });
  invalidateCategories();
  invalidateSearchVocab();
}

export async function renameCategory(id: number, name: string) {
  if (blank(name)) throw new BusinessError("카테고리 이름을 입력해 주세요");
  const r = await sql`update category set name = ${name.trim()} where id = ${id}`;
  if (r.count === 0) throw new BusinessError("카테고리가 없습니다");
  invalidateCategories();
  invalidateSearchVocab();
}

// ---------------------------------------------------------------- 쿠폰

export async function adminCoupons() {
  return (await sql`select * from coupon order by id desc`).map((c) => ({
    id: c.id as number,
    name: c.name as string,
    kind: c.coupon_type as string,
    benefit: benefitText({ discountType: c.discount_type, value: c.discount_value, maxDiscount: c.max_discount }),
    minOrderAmount: c.min_order_amount as number,
    validDays: c.valid_days as number,
    targetCategoryId: c.target_category_id as number | null,
    autoIssue: c.auto_issue as string | null,
    issuedCount: c.issued_count as number,
    totalQuantity: c.total_quantity as number | null,
    active: !!c.active,
  }));
}

export async function createCoupon(c: {
  name: string;
  kind: string;
  discountType: string;
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number;
  targetCategoryId: number | null;
  validDays: number;
  totalQuantity: number | null;
  signup: boolean;
}) {
  if (blank(c.name)) throw new BusinessError("쿠폰 이름을 입력해 주세요");
  if (c.kind !== "PRODUCT" && c.kind !== "CART") throw new BusinessError("쿠폰 종류를 골라 주세요");
  if (c.discountType !== "AMOUNT" && c.discountType !== "RATE") throw new BusinessError("할인 방식을 골라 주세요");
  if (!(c.discountValue > 0)) throw new BusinessError("할인 값을 입력해 주세요");
  if (c.discountType === "RATE" && c.discountValue > 90) throw new BusinessError("정률 할인은 90%까지예요");
  if (c.validDays < 1 || c.validDays > 365) throw new BusinessError("사용 기간은 1~365일이에요");
  await sql`insert into coupon(name, coupon_type, discount_type, discount_value, max_discount, min_order_amount, target_category_id,
      valid_days, total_quantity, downloadable, auto_issue, active, created_at)
    values (${c.name.trim()}, ${c.kind}, ${c.discountType}, ${c.discountValue}, ${c.maxDiscount}, ${c.minOrderAmount}, ${c.targetCategoryId},
      ${c.validDays}, ${c.totalQuantity}, ${!c.signup}, ${c.signup ? "SIGNUP" : null}, true, ${await now()})`;
}

export async function deactivateCoupon(id: number) {
  const r = await sql`update coupon set active = false where id = ${id}`;
  if (r.count === 0) throw new BusinessError("쿠폰이 없어요");
}

// ---------------------------------------------------------------- 오늘의 특가 (목록)

export async function adminDeals() {
  const t = await now();
  const rows = await sql`select d.id, d.vendor_item_id, p.id as product_id, p.name, d.deal_price, vi.sale_price, d.quantity, d.sold,
      d.max_per_order, d.max_per_member, d.source, d.starts_at, d.ends_at,
      (select count(distinct oi.order_id)::int from order_item oi where oi.deal_id = d.id
         and oi.status not in ('CANCELED','PAYMENT_FAILED')) as orders
    from deal d join vendor_item vi on vi.id = d.vendor_item_id join item i on i.id = vi.item_id
    join product p on p.id = i.product_id
    where d.ends_at > ${t}::timestamptz - interval '1 day'
    order by (d.starts_at <= ${t} and d.ends_at > ${t}) desc, d.ends_at desc, d.id`;
  return rows.map((d) => ({
    id: d.id as number,
    vendorItemId: d.vendor_item_id as number,
    productId: d.product_id as number,
    name: d.name as string,
    dealPrice: d.deal_price as number,
    salePrice: d.sale_price as number,
    quantity: d.quantity as number,
    sold: d.sold as number,
    maxPerOrder: d.max_per_order as number,
    maxPerMember: d.max_per_member as number,
    source: d.source as string,
    startsAt: d.starts_at as Date,
    endsAt: d.ends_at as Date,
    orders: d.orders as number,
    live: d.starts_at <= t && d.ends_at > t,
  }));
}

// ---------------------------------------------------------------- 운영 기준값

export type PolicySetting = {
  key: string;
  value: number;
  category: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  description: string;
  updatedAt: Date;
  updatedBy: string | null;
};

export async function policySettings(): Promise<PolicySetting[]> {
  const rows = await sql`select key, value, category, label, unit, min_value, max_value, description, updated_at, updated_by
    from policy_setting order by case category when '배송' then 1 when '취소·반품' then 2 when '주문·결제' then 3
      when '혜택' then 4 when '판매자' then 5 else 9 end, sort_order`;
  return rows.map((r) => ({
    key: r.key,
    value: r.value,
    category: r.category,
    label: r.label,
    unit: r.unit,
    min: r.min_value,
    max: r.max_value,
    description: r.description,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  }));
}

export async function policyHistory(limit: number) {
  const rows = await sql`select h.key, s.label, s.unit, h.old_value, h.new_value, h.reason, h.changed_by, h.changed_at
    from policy_setting_history h join policy_setting s on s.key = h.key order by h.changed_at desc, h.id desc limit ${limit}`;
  return rows.map((r) => ({
    key: r.key as string,
    label: r.label as string,
    unit: r.unit as string,
    oldValue: r.old_value as number,
    newValue: r.new_value as number,
    reason: r.reason as string,
    changedBy: r.changed_by as string,
    changedAt: r.changed_at as Date,
  }));
}

/** 값 바꾸기: 범위 검사, 사유 5자 이상, 이력 남김. 같은 값이면 아무것도 하지 않는다. 바뀌었으면 true */
export async function updatePolicy(key: string, value: number, reason: string | null, by: string): Promise<boolean> {
  const changed = await sql.begin(async (tx) => {
    const row = (await tx`select value, min_value, max_value from policy_setting where key = ${key} for update`)[0];
    if (!row) throw new BusinessError("없는 설정이에요: " + key);
    const old = row.value as number;
    if (value < row.min_value || value > row.max_value) throw new BusinessError(`값은 ${row.min_value}~${row.max_value} 사이로 정해 주세요`);
    if (value === old) return false;
    let r = (reason ?? "").trim();
    if (r.length < 5) throw new BusinessError("바꾸는 이유를 5자 이상 적어 주세요");
    if (r.length > 200) r = r.slice(0, 200);
    const t = await now();
    await tx`update policy_setting set value = ${value}, updated_at = ${t}, updated_by = ${by} where key = ${key}`;
    await tx`insert into policy_setting_history(key, old_value, new_value, reason, changed_by, changed_at)
      values (${key}, ${old}, ${value}, ${r}, ${by}, ${t})`;
    return true;
  });
  if (changed) invalidatePolicies();
  return changed;
}

// ---------------------------------------------------------------- 검색 동의어 (PostgreSQL 검색이 search_synonym을 바로 읽는다)

export async function synonyms() {
  return (await sql`select id, words, created_at from search_synonym order by id`).map((r) => ({
    id: r.id as number,
    words: (r.words as string).split(",").map((w) => w.trim()),
  }));
}

export async function addSynonym(words: string) {
  const normalized = [...new Set(words.split(",").map((w) => w.trim()).filter((w) => w !== ""))].join(", ");
  if (normalized.split(", ").length < 2) throw new BusinessError("같은 뜻 단어를 쉼표로 2개 이상 입력해 주세요 (예: 노트북, 랩탑)");
  if (normalized.length > 300) throw new BusinessError("너무 길어요 (300자까지)");
  await sql`insert into search_synonym(words) values (${normalized})`;
  invalidateSearchVocab();
}

export async function deleteSynonym(id: number) {
  await sql`delete from search_synonym where id = ${id}`;
  invalidateSearchVocab();
}

// ---------------------------------------------------------------- 시뮬레이터 현황

export async function orderStatusCounts(): Promise<Map<string, number>> {
  const rows = await sql`select status, count(*)::int n from orders group by status`;
  const m = new Map(rows.map((r) => [r.status as string, r.n as number]));
  // Java OrderStatus.values() 순서·이름 그대로 (없는 상태는 0)
  return new Map(Object.keys(ORDER_STATUS_LABEL).map((k) => [k, m.get(k) ?? 0]));
}

// ---------------------------------------------------------------- 광고 현황

export async function adReport(daysParam: number) {
  const d = daysParam === 7 || daysParam === 30 ? daysParam : 14;
  const today = kstDate(await now());
  const from = addDays(today, -(d - 1));
  const [daily, campaigns, keywords] = await Promise.all([
    sql`select to_char(g.day, 'YYYY-MM-DD') as day, coalesce(sum(a.impressions), 0)::bigint imp, coalesce(sum(a.clicks), 0)::bigint clk,
          coalesce(sum(a.cost), 0)::bigint cost, coalesce(sum(a.conversions), 0)::bigint conv, coalesce(sum(a.sales), 0)::bigint sales
        from generate_series(${from}::date, ${today}::date, interval '1 day') as g(day)
        left join ad_stat_daily a on a.day = g.day::date group by g.day order by g.day`,
    sql`select c.id, s.name as seller, p.id as product_id, p.name as product, c.status,
          coalesce(sum(a.impressions), 0)::bigint imp, coalesce(sum(a.clicks), 0)::bigint clk, coalesce(sum(a.cost), 0)::bigint cost,
          coalesce(sum(a.conversions), 0)::bigint conv, coalesce(sum(a.sales), 0)::bigint sales
        from ad_campaign c join seller s on s.id = c.seller_id join product p on p.id = c.product_id
        left join ad_stat_daily a on a.campaign_id = c.id and a.day >= ${from}::date
        group by c.id, s.name, p.id, p.name, c.status order by 8 desc, c.id limit 20`,
    sql`select k.keyword, count(distinct c.seller_id)::int advertisers, max(k.bid)::int max_bid, coalesce(sum(a.clicks), 0)::bigint clk,
          coalesce(sum(a.cost), 0)::bigint cost
        from ad_keyword k join ad_campaign c on c.id = k.campaign_id
        left join ad_stat_daily a on a.keyword_id = k.id and a.day >= ${from}::date
        group by k.keyword order by 5 desc, 2 desc limit 15`,
  ]);
  const days = daily.map((r) => ({
    day: r.day as string,
    impressions: Number(r.imp),
    clicks: Number(r.clk),
    cost: Number(r.cost),
    conversions: Number(r.conv),
    sales: Number(r.sales),
  }));
  const sum = (k: "impressions" | "clicks" | "cost" | "conversions" | "sales") => days.reduce((s, x) => s + x[k], 0);
  const total = { impressions: sum("impressions"), clicks: sum("clicks"), cost: sum("cost"), conversions: sum("conversions"), sales: sum("sales") };
  return {
    days: d,
    daily: days,
    maxCost: Math.max(1, ...days.map((x) => x.cost)),
    total: { ...total, ctr: total.impressions === 0 ? 0 : (total.clicks * 100) / total.impressions },
    campaigns: campaigns.map((c) => {
      const cost = Number(c.cost);
      const sales = Number(c.sales);
      return {
        id: c.id as number,
        seller: c.seller as string,
        productId: c.product_id as number,
        product: c.product as string,
        status: c.status as string,
        impressions: Number(c.imp),
        clicks: Number(c.clk),
        cost,
        conversions: Number(c.conv),
        roas: cost === 0 ? 0 : Math.round((sales * 100) / cost),
      };
    }),
    keywords: keywords.map((k) => ({
      keyword: k.keyword as string,
      advertisers: k.advertisers as number,
      maxBid: k.max_bid as number,
      clicks: Number(k.clk),
      cost: Number(k.cost),
    })),
  };
}

// ---------------------------------------------------------------- 보낸 메일함 (모의)

export async function mockOutbox(to: string | null) {
  const where = to == null || to.trim() === "" ? sql`` : sql`where to_email ilike ${"%" + to.trim() + "%"}`;
  const [mails, today] = await Promise.all([
    sql`select id, to_email, category, subject, body, link, created_at, read_at is not null as read from mock_email ${where}
        order by created_at desc, id desc limit 100`,
    sql`select count(*)::int n from mock_email where created_at >= current_date`,
  ]);
  return {
    today: today[0].n as number,
    mails: mails.map((m) => ({
      id: m.id as number,
      to: m.to_email as string,
      category: m.category as string,
      subject: m.subject as string,
      body: m.body as string,
      createdAt: m.created_at as Date,
      read: !!m.read,
    })),
  };
}
