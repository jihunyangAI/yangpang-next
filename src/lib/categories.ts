import "server-only";
import { sql } from "./db";

/** 카테고리 트리 (Java CategoryMenu). 자주 바뀌지 않으므로 1분 동안 기억한다 */
export type CatNode = { id: number; parentId: number | null; name: string; depth: number; icon: string | null; children: CatNode[] };

type Tree = { roots: CatNode[]; byId: Map<number, CatNode>; at: number };
let tree: Tree | null = null;

export async function categoryTree(): Promise<Tree> {
  if (tree && Date.now() - tree.at < 60_000) return tree;
  const rows = await sql`select id, parent_id, name, depth, icon from category order by depth, sort_order, id`;
  const byId = new Map<number, CatNode>();
  const roots: CatNode[] = [];
  for (const r of rows) {
    const node: CatNode = { id: r.id, parentId: r.parent_id, name: r.name, depth: r.depth, icon: r.icon, children: [] };
    byId.set(node.id, node);
    if (node.parentId == null) roots.push(node);
    else byId.get(node.parentId)?.children.push(node);
  }
  tree = { roots, byId, at: Date.now() };
  return tree;
}

export function invalidateCategories() {
  tree = null;
}

export async function categoryRoots(): Promise<CatNode[]> {
  return (await categoryTree()).roots;
}

export async function findCategory(id: number | null | undefined): Promise<CatNode | null> {
  if (id == null) return null;
  return (await categoryTree()).byId.get(id) ?? null;
}

/** 대분류부터 자기 자신까지 */
export async function categoryPath(id: number): Promise<CatNode[]> {
  const t = await categoryTree();
  const path: CatNode[] = [];
  let node = t.byId.get(id);
  while (node) {
    path.unshift(node);
    node = node.parentId == null ? undefined : t.byId.get(node.parentId);
  }
  return path;
}

/** 자기 자신 + 모든 하위 카테고리 id */
export async function selfAndDescendantIds(id: number): Promise<number[]> {
  const node = await findCategory(id);
  const ids: number[] = [];
  const collect = (n: CatNode) => {
    ids.push(n.id);
    n.children.forEach(collect);
  };
  if (node) collect(node);
  return ids;
}

/** 카테고리 id → 자기 자신과 모든 상위 id (쿠폰 대상 판정용, Java CategoryPaths) */
export async function categoryAncestors(): Promise<Map<number, Set<number>>> {
  const t = await categoryTree();
  const out = new Map<number, Set<number>>();
  for (const [id] of t.byId) {
    const path = new Set<number>();
    let cur: number | null | undefined = id;
    while (cur != null && !path.has(cur)) {
      path.add(cur);
      cur = t.byId.get(cur)?.parentId;
    }
    out.set(id, path);
  }
  return out;
}
