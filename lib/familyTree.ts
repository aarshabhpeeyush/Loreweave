/**
 * Pure family-tree logic: validation, generation computation and auto-layout.
 *
 * Link kinds:
 *  - parent      from → to is one generation down
 *  - descendant  a time skip: `to` descends from `from` across unknown generations
 *  - spouse / sibling   same generation
 *  - ally / pet  hang off a family member, placed beside them
 */
import dagre from '@dagrejs/dagre';
import type { FamilyLink, FamilyLinkKind, FamilyMember } from '@/lib/schemas/entities';

export interface FamilyTreeData {
  members: FamilyMember[];
  links: FamilyLink[];
}

export type FamilyLinkError =
  | 'self-parenting'
  | 'self-link'
  | 'self-marriage'
  | 'cycle'
  | 'too-many-parents'
  | 'duplicate'
  | 'unknown-member'
  | 'parent-spouse-conflict'
  | 'ancestor-sibling';

export const FAMILY_ERROR_TEXT: Record<FamilyLinkError, string> = {
  'self-parenting': 'Someone cannot be their own parent.',
  'self-link': 'Pick two different people.',
  'self-marriage': 'Someone cannot marry themselves.',
  cycle: 'That would make someone their own ancestor.',
  'too-many-parents': 'A person can have at most two parents.',
  duplicate: 'That link already exists.',
  'unknown-member': 'Both people must be in this family tree.',
  'parent-spouse-conflict': 'An ancestor and their descendant cannot also be spouses.',
  'ancestor-sibling': 'An ancestor and their descendant cannot also be siblings.',
};

export type ValidationResult = { ok: true } | { ok: false; reason: FamilyLinkError };

/** Generation gap used for a time-skip link (leaves an empty band for the "…" label). */
export const TIME_SKIP_GAP = 2;

const ANCESTRY: FamilyLinkKind[] = ['parent', 'descendant'];
const UNDIRECTED: FamilyLinkKind[] = ['spouse', 'sibling', 'ally'];

function ancestryLinks(links: FamilyLink[]) {
  return links.filter((l) => ANCESTRY.includes(l.kind));
}

/** True when `ancestor` is (transitively, via parent or time-skip links) above `descendant`. */
export function isAncestor(links: FamilyLink[], ancestor: string, descendant: string): boolean {
  const childrenOf = new Map<string, string[]>();
  for (const l of ancestryLinks(links)) {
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

function sameLink(a: Pick<FamilyLink, 'kind' | 'from' | 'to'>, b: Pick<FamilyLink, 'kind' | 'from' | 'to'>) {
  if (a.kind !== b.kind) return false;
  if (a.from === b.from && a.to === b.to) return true;
  return UNDIRECTED.includes(a.kind) && a.from === b.to && a.to === b.from;
}

export function validateFamilyLink(
  tree: FamilyTreeData,
  link: Pick<FamilyLink, 'kind' | 'from' | 'to'>,
): ValidationResult {
  const ids = new Set(tree.members.map((m) => m.id));
  if (!ids.has(link.from) || !ids.has(link.to)) return { ok: false, reason: 'unknown-member' };
  if (link.from === link.to) {
    if (link.kind === 'parent') return { ok: false, reason: 'self-parenting' };
    if (link.kind === 'spouse') return { ok: false, reason: 'self-marriage' };
    return { ok: false, reason: 'self-link' };
  }
  if (tree.links.some((l) => sameLink(l, link))) return { ok: false, reason: 'duplicate' };

  const related = isAncestor(tree.links, link.from, link.to) || isAncestor(tree.links, link.to, link.from);
  switch (link.kind) {
    case 'spouse':
      return related ? { ok: false, reason: 'parent-spouse-conflict' } : { ok: true };
    case 'sibling':
      return related ? { ok: false, reason: 'ancestor-sibling' } : { ok: true };
    case 'parent':
    case 'descendant': {
      // from → to creates a cycle if `to` is already above `from`.
      if (isAncestor(tree.links, link.to, link.from)) return { ok: false, reason: 'cycle' };
      if (link.kind === 'parent') {
        const existingParents = tree.links.filter((l) => l.kind === 'parent' && l.to === link.to).length;
        if (existingParents >= 2) return { ok: false, reason: 'too-many-parents' };
      }
      return { ok: true };
    }
    default:
      return { ok: true };
  }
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
 * Generation row per member. Roots are 0; a child sits one row below its
 * deepest parent; a time-skip descendant sits TIME_SKIP_GAP rows below;
 * spouses and siblings share a row; allies and pets sit beside the person
 * they are attached to.
 */
export function computeGenerations(tree: FamilyTreeData): Map<string, number> {
  const gen = new Map<string, number>(tree.members.map((m) => [m.id, 0]));
  const role = new Map(tree.members.map((m) => [m.id, m.role]));
  const limit = tree.members.length * 3 + 3;
  for (let i = 0; i < limit; i++) {
    let changed = false;
    const raise = (id: string, want: number) => {
      if ((gen.get(id) ?? 0) < want) {
        gen.set(id, want);
        changed = true;
      }
    };
    for (const l of tree.links) {
      const a = gen.get(l.from) ?? 0;
      const b = gen.get(l.to) ?? 0;
      if (l.kind === 'parent') raise(l.to, a + 1);
      else if (l.kind === 'descendant') raise(l.to, a + TIME_SKIP_GAP);
      else if (l.kind === 'spouse' || l.kind === 'sibling') {
        raise(l.from, b);
        raise(l.to, a);
      } else {
        // ally / pet: the non-family side follows the family side.
        const fromFamily = role.get(l.from) === 'family';
        const toFamily = role.get(l.to) === 'family';
        if (fromFamily && !toFamily && b !== a) {
          gen.set(l.to, a);
          changed = changed || b !== a;
        } else if (toFamily && !fromFamily && a !== b) {
          gen.set(l.from, b);
          changed = true;
        }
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
  /** Era label per generation row (when the people in it agree). */
  rowEras: Map<number, string>;
  /** Rows that are empty because a time skip jumps over them. */
  skipRows: { row: number; label: string }[];
  rowY: (row: number) => number;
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
  const rowY = (row: number) => row * (nodeHeight + rankGap);

  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'TB', nodesep: nodeGap, ranksep: rankGap });
  g.setDefaultEdgeLabel(() => ({}));
  for (const m of tree.members) g.setNode(m.id, { width: nodeWidth, height: nodeHeight });
  for (const l of tree.links) {
    if (l.kind === 'parent') g.setEdge(l.from, l.to, { weight: 2, minlen: 1 });
    if (l.kind === 'descendant') g.setEdge(l.from, l.to, { weight: 1, minlen: TIME_SKIP_GAP });
  }
  if (tree.members.length) dagre.layout(g);

  const positions: Record<string, { x: number; y: number }> = {};
  const rows = new Map<number, string[]>();
  for (const m of tree.members) {
    const n = g.node(m.id) as { x: number } | undefined;
    const gi = generations.get(m.id) ?? 0;
    positions[m.id] = { x: (n?.x ?? 0) - nodeWidth / 2, y: rowY(gi) };
    rows.set(gi, [...(rows.get(gi) ?? []), m.id]);
  }

  // People attached beside someone: spouses first, then siblings, allies, pets.
  const attached = new Map<string, string[]>();
  const order: FamilyLinkKind[] = ['spouse', 'sibling', 'ally', 'pet'];
  for (const kind of order) {
    for (const l of tree.links) {
      if (l.kind !== kind) continue;
      attached.set(l.from, [...(attached.get(l.from) ?? []), l.to]);
      if (kind !== 'pet') attached.set(l.to, [...(attached.get(l.to) ?? []), l.from]);
    }
  }
  for (const ids of rows.values()) {
    ids.sort((a, b) => positions[a].x - positions[b].x);
    const ordered: string[] = [];
    const place = (id: string) => {
      if (ordered.includes(id)) return;
      ordered.push(id);
      for (const s of attached.get(id) ?? []) if (ids.includes(s) && !ordered.includes(s)) place(s);
    };
    ids.forEach(place);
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

  // Era per row: shown when every family member in the row agrees.
  const rowEras = new Map<number, string>();
  for (const [row, ids] of rows) {
    const eras = new Set(
      ids
        .map((id) => tree.members.find((m) => m.id === id)!)
        .filter((m) => m.role === 'family' && m.era.trim())
        .map((m) => m.era.trim()),
    );
    if (eras.size === 1) rowEras.set(row, [...eras][0]);
  }
  const skipRows: { row: number; label: string }[] = [];
  for (const l of tree.links) {
    if (l.kind !== 'descendant') continue;
    const a = generations.get(l.from) ?? 0;
    const b = generations.get(l.to) ?? 0;
    for (let r = a + 1; r < b; r++) {
      if (!rows.has(r) && !skipRows.some((s) => s.row === r)) skipRows.push({ row: r, label: l.label || 'time skip' });
    }
  }

  return { positions, generations, rowEras, skipRows, rowY, width, height, nodeWidth, nodeHeight };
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

export function updateLink(tree: FamilyTreeData, id: string, patch: Partial<Pick<FamilyLink, 'label'>>): FamilyTreeData {
  return { ...tree, links: tree.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}

export function removeLink(tree: FamilyTreeData, linkId: string): FamilyTreeData {
  return { ...tree, links: tree.links.filter((l) => l.id !== linkId) };
}
