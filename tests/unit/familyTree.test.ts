import { describe, expect, it } from 'vitest';
import { computeGenerations, layoutFamilyTree, validateFamilyLink, validateFamilyTree, type FamilyTreeData } from '@/lib/familyTree';
import type { FamilyLink, FamilyMember } from '@/lib/schemas/entities';

const m = (id: string): FamilyMember => ({ id, name: id, born: '', died: '', characterId: null });
let n = 0;
const parent = (from: string, to: string): FamilyLink => ({ id: `l${n++}`, kind: 'parent', from, to });
const spouse = (from: string, to: string): FamilyLink => ({ id: `l${n++}`, kind: 'spouse', from, to });

// grandpa+grandma -> mum ; mum+dad -> kid1, kid2 ; kid1 -> baby
const tree: FamilyTreeData = {
  members: ['grandpa', 'grandma', 'mum', 'dad', 'kid1', 'kid2', 'baby'].map(m),
  links: [
    spouse('grandpa', 'grandma'),
    parent('grandpa', 'mum'),
    parent('grandma', 'mum'),
    spouse('mum', 'dad'),
    parent('mum', 'kid1'),
    parent('dad', 'kid1'),
    parent('mum', 'kid2'),
    parent('dad', 'kid2'),
    parent('kid1', 'baby'),
  ],
};

describe('family tree validation', () => {
  it('rejects self-parenting', () => {
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'mum', to: 'mum' })).toEqual({ ok: false, reason: 'self-parenting' });
  });
  it('rejects direct and indirect cycles', () => {
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'kid1', to: 'mum' })).toEqual({ ok: false, reason: 'cycle' });
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'baby', to: 'grandpa' })).toEqual({ ok: false, reason: 'cycle' });
  });
  it('rejects a third parent', () => {
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'grandpa', to: 'kid1' })).toEqual({ ok: false, reason: 'too-many-parents' });
  });
  it('rejects duplicates, self-marriage and parent/child marriage', () => {
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'mum', to: 'kid1' })).toEqual({ ok: false, reason: 'duplicate' });
    expect(validateFamilyLink(tree, { kind: 'spouse', from: 'dad', to: 'mum' })).toEqual({ ok: false, reason: 'duplicate' });
    expect(validateFamilyLink(tree, { kind: 'spouse', from: 'kid1', to: 'kid1' })).toEqual({ ok: false, reason: 'self-marriage' });
    expect(validateFamilyLink(tree, { kind: 'spouse', from: 'grandma', to: 'baby' })).toEqual({ ok: false, reason: 'parent-spouse-conflict' });
  });
  it('rejects unknown members', () => {
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'ghost', to: 'kid1' })).toEqual({ ok: false, reason: 'unknown-member' });
  });
  it('accepts valid links and validates whole trees', () => {
    expect(validateFamilyLink(tree, { kind: 'parent', from: 'kid2', to: 'baby' })).toEqual({ ok: true });
    expect(validateFamilyTree(tree)).toEqual([]);
    expect(validateFamilyTree({ members: tree.members, links: [...tree.links, parent('baby', 'grandpa')] })).toEqual(['cycle']);
  });
});

describe('family tree layout', () => {
  it('assigns generations, aligning spouses', () => {
    const g = computeGenerations(tree);
    expect(g.get('grandpa')).toBe(0);
    expect(g.get('grandma')).toBe(0);
    expect(g.get('mum')).toBe(1);
    expect(g.get('dad')).toBe(1); // married in, aligned with spouse
    expect(g.get('kid1')).toBe(2);
    expect(g.get('baby')).toBe(3);
  });

  it('places each generation on its own row with no overlaps', () => {
    const L = layoutFamilyTree(tree, { nodeWidth: 100, nodeHeight: 40, rankGap: 50, nodeGap: 10 });
    expect(L.positions.mum.y).toBe(L.positions.dad.y);
    expect(L.positions.kid1.y).toBeGreaterThan(L.positions.mum.y);
    expect(L.positions.baby.y).toBeGreaterThan(L.positions.kid1.y);
    const rows = new Map<number, number[]>();
    for (const p of Object.values(L.positions)) rows.set(p.y, [...(rows.get(p.y) ?? []), p.x]);
    for (const xs of rows.values()) {
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(100);
    }
    expect(Math.min(...Object.values(L.positions).map((p) => p.x))).toBe(0);
  });

  it('handles an empty tree', () => {
    expect(layoutFamilyTree({ members: [], links: [] }).width).toBe(0);
  });
});
