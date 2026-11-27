import "server-only";
import { sql } from "../db";
import { now } from "../clock";
import { BusinessError } from "../flash";
import { safePath } from "../auth";
import { addDays, atKst } from "../kst";
import { THEMES, toExhibition, type Exhibition, type Theme } from "../display";

/** 관리자 전시 관리: 홈 섹션 구성(AdminHomeController), 메인 배너(AdminBannerController), 기획전(ExhibitionService) */

const blank = (s: string | null | undefined) => (s == null || s.trim() === "" ? null : s.trim());

function theme(t: string): Theme {
  if (!(t in THEMES)) throw new BusinessError("색상을 골라 주세요");
  return t as Theme;
}

/** 'yyyy-MM-dd' 확인 */
function dateStr(s: string | null | undefined, label: string): string | null {
  const v = blank(s);
  if (v == null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new BusinessError(label + " 날짜 형식이 맞지 않아요");
  return v;
}

// ---------------------------------------------------------------- 홈 섹션

export async function adminHomeSections() {
  return (await sql`select kind, title, visible, sort_order from home_section order by sort_order, kind`).map((r) => ({
    kind: r.kind as string,
    title: r.title as string,
    visible: !!r.visible,
    sortOrder: r.sort_order as number,
  }));
}

/** 폼 값: title_KIND, visible_KIND(체크 시 true), order_KIND */
export async function saveHomeSections(params: Map<string, string>) {
  await sql.begin(async (tx) => {
    const kinds = (await tx`select kind from home_section`).map((r) => r.kind as string);
    for (const k of kinds) {
      const title = (params.get("title_" + k) ?? "").trim();
      if (title.length === 0 || title.length > 50) throw new BusinessError("섹션 제목은 1~50자예요");
      const raw = (params.get("order_" + k) ?? "0").trim();
      if (!/^[+-]?\d+$/.test(raw)) throw new BusinessError("순서는 숫자로 입력해 주세요");
      await tx`update home_section set title = ${title}, visible = ${params.get("visible_" + k) === "true"}, sort_order = ${parseInt(raw, 10)} where kind = ${k}`;
    }
  });
}

/** 한 칸 위/아래로 */
export async function moveHomeSection(kind: string, dir: string) {
  await sql.begin(async (tx) => {
    const order = (await tx`select kind from home_section order by sort_order, kind`).map((r) => r.kind as string);
    const i = order.indexOf(kind);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < order.length) {
      order[i] = order[j];
      order[j] = kind;
      for (let n = 0; n < order.length; n++) await tx`update home_section set sort_order = ${(n + 1) * 10} where kind = ${order[n]}`;
    }
  });
}

// ---------------------------------------------------------------- 배너

export type AdminBanner = {
  id: number;
  title: string;
  subtitle: string | null;
  caption: string | null;
  linkUrl: string;
  theme: Theme;
  sortOrder: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  showing: boolean;
};

export async function adminBanners(): Promise<AdminBanner[]> {
  const t = await now();
  const rows = await sql`select * from banner order by sort_order, id`;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    caption: r.caption,
    linkUrl: r.link_url,
    theme: r.theme,
    sortOrder: r.sort_order,
    active: !!r.active,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    showing: !!r.active && (!r.starts_at || t >= r.starts_at) && (!r.ends_at || t < r.ends_at),
  }));
}

export async function createBanner(b: {
  title: string;
  subtitle: string | null;
  caption: string | null;
  linkUrl: string;
  theme: string;
  sortOrder: number;
  startsOn: string | null;
  endsOn: string | null;
}) {
  if (!b.title.trim()) throw new BusinessError("제목을 입력해 주세요");
  // 배너 링크는 사이트 안 경로만 (외부 피싱 링크 방지)
  const link = safePath(b.linkUrl.trim());
  if (link == null) throw new BusinessError("링크는 /로 시작하는 사이트 안 경로만 쓸 수 있어요 (예: /deals)");
  const startsOn = dateStr(b.startsOn, "시작일");
  const endsOn = dateStr(b.endsOn, "종료일");
  const starts = startsOn == null ? null : atKst(startsOn);
  const ends = endsOn == null ? null : atKst(addDays(endsOn, 1));
  await sql`insert into banner(title, subtitle, caption, link_url, theme, sort_order, active, starts_at, ends_at, created_at)
    values (${b.title.trim().slice(0, 60)}, ${blank(b.subtitle)}, ${blank(b.caption)}, ${link}, ${theme(b.theme)}, ${b.sortOrder}, true,
            ${starts}, ${ends}, ${await now()})`;
}

export async function toggleBanner(id: number) {
  const r = await sql`update banner set active = not active where id = ${id}`;
  if (r.count === 0) throw new BusinessError("배너가 없어요");
}

export async function moveBanner(id: number, sortOrder: number) {
  await sql`update banner set sort_order = ${sortOrder} where id = ${id}`;
}

export async function deleteBanner(id: number) {
  await sql`delete from banner where id = ${id}`;
}

// ---------------------------------------------------------------- 기획전

export type AdminExhibition = Exhibition & { live: boolean; productCount: number };

const isLive = (e: Exhibition, t: Date) => e.active && e.startsAt <= t && e.endsAt > t;

export async function adminExhibitions(): Promise<AdminExhibition[]> {
  const t = await now();
  const [rows, counts] = await Promise.all([
    sql`select * from exhibition order by id desc`,
    sql`select exhibition_id, count(*)::int n from exhibition_product group by exhibition_id`,
  ]);
  const m = new Map(counts.map((c) => [c.exhibition_id as number, c.n as number]));
  return rows.map((r) => {
    const e = toExhibition(r);
    return { ...e, live: isLive(e, t), productCount: m.get(e.id) ?? 0 };
  });
}

export async function createExhibition(x: {
  slug: string;
  title: string;
  subtitle: string | null;
  theme: string;
  couponId: number | null;
  startsOn: string;
  endsOn: string;
  sortOrder: number;
}): Promise<number> {
  const s = (x.slug ?? "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,58}$/.test(s)) throw new BusinessError("주소 이름은 영문 소문자·숫자·하이픈 2~60자예요 (예: winter-camping)");
  if ((await sql`select 1 from exhibition where slug = ${s}`).length > 0) throw new BusinessError("이미 쓰는 주소 이름이에요");
  if (!x.title || !x.title.trim()) throw new BusinessError("제목을 입력해 주세요");
  const startsOn = dateStr(x.startsOn, "시작일");
  const endsOn = dateStr(x.endsOn, "종료일");
  if (startsOn == null || endsOn == null) throw new BusinessError("시작일과 종료일을 입력해 주세요");
  const startsAt = atKst(startsOn);
  const endsAt = atKst(addDays(endsOn, 1));
  if (!(endsAt > startsAt)) throw new BusinessError("종료일이 시작일보다 뒤여야 해요");
  const r = await sql`insert into exhibition(slug, title, subtitle, theme, coupon_id, starts_at, ends_at, active, sort_order)
    values (${s}, ${x.title.trim()}, ${blank(x.subtitle)}, ${theme(x.theme)}, ${x.couponId}, ${startsAt}, ${endsAt}, true, ${x.sortOrder})
    returning id`;
  return r[0].id as number;
}

export async function adminExhibition(id: number) {
  const r = (await sql`select * from exhibition where id = ${id}`)[0];
  if (!r) return null;
  const e = toExhibition(r);
  const rows = await sql`select ep.section, p.id, p.name, p.rep_sale_price, p.status, p.sold_out from exhibition_product ep
    join product p on p.id = ep.product_id where ep.exhibition_id = ${id}
    order by min(ep.sort_order) over (partition by ep.section), ep.sort_order`;
  return {
    e,
    live: isLive(e, await now()),
    rows: rows.map((x) => ({
      section: x.section as string,
      id: x.id as number,
      name: x.name as string,
      repSalePrice: x.rep_sale_price as number | null,
      status: x.status as string,
      soldOut: !!x.sold_out,
    })),
  };
}

/** 상품 번호 여러 개를 한 구역(section)에 추가. 없는 번호는 건너뛰고, 추가한 수를 돌려준다 */
export async function addExhibitionProducts(exhibitionId: number, section: string, productIdsText: string): Promise<{ added: number; requested: number }> {
  const ids: number[] = [];
  for (const t of productIdsText.split(/[,\s]+/)) {
    if (t.trim() === "") continue;
    if (!/^[+-]?\d+$/.test(t.trim())) throw new BusinessError("상품 번호는 숫자로 쉼표나 공백으로 구분해 주세요: " + t);
    ids.push(parseInt(t.trim(), 10));
  }
  if (ids.length === 0) throw new BusinessError("상품 번호를 입력해 주세요");
  if (!section || !section.trim()) throw new BusinessError("구역 이름을 입력해 주세요 (예: 텐트·타프)");
  return sql.begin(async (tx) => {
    if ((await tx`select 1 from exhibition where id = ${exhibitionId}`).length === 0) throw new BusinessError("기획전이 없어요");
    let sort = ((await tx`select coalesce(max(sort_order), 0)::int m from exhibition_product where exhibition_id = ${exhibitionId}`)[0].m as number) ?? 0;
    let added = 0;
    for (const pid of ids) {
      const r = await tx`insert into exhibition_product(exhibition_id, product_id, section, sort_order)
        select ${exhibitionId}, id, ${section.trim()}, ${++sort} from product where id = ${pid} on conflict do nothing`;
      added += r.count;
    }
    return { added, requested: ids.length };
  });
}

export async function removeExhibitionProduct(exhibitionId: number, productId: number) {
  await sql`delete from exhibition_product where exhibition_id = ${exhibitionId} and product_id = ${productId}`;
}

export async function toggleExhibition(id: number) {
  const r = await sql`update exhibition set active = not active where id = ${id}`;
  if (r.count === 0) throw new BusinessError("기획전이 없어요");
}

/** 기획전 전용 쿠폰 후보 (배포 중 + 쿠폰존 노출) */
export async function exhibitionCouponOptions() {
  return (await sql`select id, name from coupon where active and downloadable order by id desc`).map((r) => ({ id: r.id as number, name: r.name as string }));
}
