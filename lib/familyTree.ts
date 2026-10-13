/**
 * Pure family-tree logic: validation, generation computation and auto-layout.
 */
import dagre from '@dagrejs/dagre';
import type { FamilyLink, FamilyMember } from '@/lib/schemas/entities';

export interface FamilyTreeData {
  members: FamilyMember[];
  links: FamilyLink[];
}

export type FamilyLinkError =
  | 'self-parenting'
  | 'self-marriage'
  | 'cycle'
  | 'too-many-parents'
  | 'duplicate'
  | 'unknown-member'
  | 'parent-spouse-conflict';

export const FAMILY_ERROR_TEXT: Record<FamilyLinkError, string> = {
  'self-parenting': 'Someone cannot be their own parent.',
  'self-marriage': 'Someone cannot marry themselves.',
  cycle: 'That would make someone their own ancestor.',
  'too-many-parents': 'A person can have at most two parents.',
  duplicate: 'That link already exists.',
  'unknown-member': 'Both people must be in this family tree.',
  'parent-spouse-conflict': 'A parent and child cannot also be spouses.',
};

export type ValidationResult = { ok: true } | { ok: false; reason: FamilyLinkError };

function parentLinks(links: FamilyLink[]) {
  return links.filter((l) => l.kind === 'parent');
}

/** True when `ancestor` is (transitively) a parent of `descendant`. */
export function isAncestor(links: FamilyLink[], ancestor: string, descendant: string): boolean {
  const childrenOf = new Map<string, string[]>();
  for (const l of parentLinks(links)) {
    const list = childrenOf.get(l.from) ?? [];
    list.push(l.to);
    childrenOf.set(l.from, list);
  }
  const stack = [ancestor];
  const seen = new Set<string>();
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === descendant) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    stack.push(...(childrenOf.get(cur) ?? []));
  }
  return false;
}

export function validateFamilyLink(
  tree: FamilyTreeData,
  link: Pick<FamilyLink, 'kind' | 'from' | 'to'>,
): ValidationResult {
  const ids = new Set(tree.members.map((m) => m.id));
  if (!ids.has(link.from) || !ids.has(link.to)) return { ok: false, reason: 'unknown-member' };

  if (link.kind === 'spouse') {
    if (link.from === link.to) return { ok: false, reason: 'self-marriage' };
    const dup = tree.links.some(
      (l) =>
        l.kind === 'spouse' &&
        ((l.from === link.from && l.to === link.to) || (l.from === link.to && l.to === link.from)),
    );
    if (dup) return { ok: false, reason: 'duplicate' };
    if (isAncestor(tree.links, link.from, link.to) || isAncestor(tree.links, link.to, link.from)) {
      return { ok: false, reason: 'parent-spouse-conflict' };
    }
    return { ok: true };
  }

  if (link.from === link.to) return { ok: false, reason: 'self-parenting' };
  if (tree.links.some((l) => l.kind === 'parent' && l.from === link.from && l.to === link.to)) {
    return { ok: false, reason: 'duplicate' };
  }
  // Adding parent(from) -> child(to) creates a cycle if `to` is already an ancestor of `from`.
  if (isAncestor(tree.links, link.to, link.from)) return { ok: false, reason: 'cycle' };
  const existingParents = tree.links.filter((l) => l.kind === 'parent' && l.to === link.to).length;
  if (existingParents >= 2) return { ok: false, reason: 'too-many-parents' };
  return { ok: true };
}

/** Validate an entire tree (used on import / load). Returns every problem found. */
export function validateFamilyTree(tree: FamilyTreeData): FamilyLinkError[] {
  const problems: FamilyLinkError[] = [];
  const accepted: FamilyLink[] = [];
  for (const link of tree.links) {
    const r = validateFamilyLink({ members: tree.members, links: accepted }, link);
    if (r.ok) accepted.push(link);
    else problems.push(r.reason);
  }
  return problems;
}

/**
 * Generation number per member: roots are 0, a child sits one below its
 * deepest parent, and spouses are aligned to the same generation.
 */
export function computeGenerations(tree: FamilyTreeData): Map<string, number> {
  const gen = new Map<string, number>(tree.members.map((m) => [m.id, 0]));
  const parents = parentLinks(tree.links);
  const spouses = tree.links.filter((l) => l.kind === 'spouse');
  // Bounded relaxation; the parent graph is acyclic so this converges.
  const limit = tree.members.length * 2 + 2;
  for (let i = 0; i < limit; i++) {
    let changed = false;
    for (const l of parents) {
      const want = (gen.get(l.from) ?? 0) + 1;
      if ((gen.get(l.to) ?? 0) < want) {
        gen.set(l.to, want);
        changed = true;
      }
    }
    for (const l of spouses) {
      const a = gen.get(l.from) ?? 0;
      const b = gen.get(l.to) ?? 0;
      if (a !== b) {
        const m = Math.max(a, b);
        gen.set(l.from, m);
        gen.set(l.to, m);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return gen;
}

export interface LayoutOptions {
  nodeWidth?: number;
  nodeHeight?: number;
  rankGap?: number;
  nodeGap?: number;
}

export interface FamilyLayout {
  positions: Record<string, { x: number; y: number }>;
  generations: Map<string, number>;
  width: number;
  height: number;
  nodeWidth: number;
  nodeHeight: number;
}

/** Auto-layout: dagre for horizontal ordering, generations for vertical rows. */
export function layoutFamilyTree(tree: FamilyTreeData, opts: LayoutOptions = {}): FamilyLayout {
  const nodeWidth = opts.nodeWidth ?? 150;
  const nodeHeight = opts.nodeHeight ?? 56;
  const rankGap = opts.rankGap ?? 70;
  const nodeGap = opts.nodeGap ?? 28;
  const generations = computeGenerations(tree);

  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'TB', nodesep: nodeGap, ranksep: rankGap });
  g.setDefaultEdgeLabel(() => ({}));
  for (const m of tree.members) g.setNode(m.id, { width: nodeWidth, height: nodeHeight });
  for (const l of tree.links) {
    if (l.kind === 'parent') g.setEdge(l.from, l.to, { weight: 2, minlen: 1 });
  }
  if (tree.members.length) dagre.layout(g);

  const positions: Record<string, { x: number; y: number }> = {};
  const rows = new Map<number, string[]>();
  for (const m of tree.members) {
    const n = g.node(m.id) as { x: number } | undefined;
    const gi = generations.get(m.id) ?? 0;
    positions[m.id] = { x: (n?.x ?? 0) - nodeWidth / 2, y: gi * (nodeHeight + rankGap) };
    rows.set(gi, [...(rows.get(gi) ?? []), m.id]);
  }

  // Keep spouses adjacent, then resolve overlaps within each generation row.
  const spouseOf = new Map<string, string>();
  for (const l of tree.links) {
    if (l.kind === 'spouse') {
      spouseOf.set(l.from, l.to);
      spouseOf.set(l.to, l.from);
    }
  }
  for (const ids of rows.values()) {
    ids.sort((a, b) => positions[a].x - positions[b].x);
    const ordered: string[] = [];
    for (const id of ids) {
      if (ordered.includes(id)) continue;
      ordered.push(id);
      const s = spouseOf.get(id);
      if (s && ids.includes(s) && !ordered.includes(s)) ordered.push(s);
    }
    let minX = -Infinity;
    for (const id of ordered) {
      const p = positions[id];
      if (p.x < minX) p.x = minX;
      minX = p.x + nodeWidth + nodeGap;
    }
  }

  const xs = Object.values(positions);
  const left = xs.length ? Math.min(...xs.map((p) => p.x)) : 0;
  for (const p of xs) p.x -= left;
  const width = xs.length ? Math.max(...xs.map((p) => p.x)) + nodeWidth : 0;
  const height = xs.length ? Math.max(...xs.map((p) => p.y)) + nodeHeight : 0;
  return { positions, generations, width, height, nodeWidth, nodeHeight };
}

/* Immutable edit helpers */

export function addMember(tree: FamilyTreeData, member: FamilyMember): FamilyTreeData {
  return { ...tree, members: [...tree.members, member] };
}

export function updateMember(tree: FamilyTreeData, id: string, patch: Partial<FamilyMember>): FamilyTreeData {
  return { ...tree, members: tree.members.map((m) => (m.id === id ? { ...m, ...patch, id } : m)) };
}

export function removeMember(tree: FamilyTreeData, id: string): FamilyTreeData {
  return {
    members: tree.members.filter((m) => m.id !== id),
    links: tree.links.filter((l) => l.from !== id && l.to !== id),
  };
}

export function removeLink(tree: FamilyTreeData, linkId: string): FamilyTreeData {
  return { ...tree, links: tree.links.filter((l) => l.id !== linkId) };
}
