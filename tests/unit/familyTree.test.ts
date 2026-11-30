import { describe, expect, it } from 'vitest';
import { computeGenerations, layoutFamilyTree, validateFamilyLink, validateFamilyTree, type FamilyTreeData } from '@/lib/familyTree';
import type { FamilyLink, FamilyMember } from '@/lib/schemas/entities';

const m = (id: string, role: FamilyMember['role'] = 'family', era = ''): FamilyMember => ({ id, name: id, born: '', died: '', role, era, characterId: null });
let n = 0;
const parent = (from: string, to: string): FamilyLink => ({ id: `l${n++}`, kind: 'parent', from, to, label: '' });
const spouse = (from: string, to: string): FamilyLink => ({ id: `l${n++}`, kind: 'spouse', from, to, label: '' });
const lk = (kind: FamilyLink['kind'], from: string, to: string, label = ''): FamilyLink => ({ id: `l${n++}`, kind, from, to, label });

// grandpa+grandma -> mum ; mum+dad -> kid1, kid2 ; kid1 -> baby
const tree: FamilyTreeData = {
  members: ['grandpa', 'grandma', 'mum', 'dad', 'kid1', 'kid2', 'baby'].map((id) => m(id)),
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

describe('eras, time skips, allies and pets', () => {
  // Heian-era Kaneko family, then a time skip to the modern-day main characters.
  const kaneko: FamilyTreeData = {
    members: [m('hiro', 'family', 'Heian era'), m('aiko', 'family', 'Heian era'), m('kenji', 'family', 'Heian era'), m('ryo', 'family', 'Modern day'), m('ren', 'family', 'Modern day'), m('obake', 'pet'), m('samurai', 'ally')],
    links: [
      lk('spouse', 'hiro', 'aiko'),
      lk('parent', 'hiro', 'kenji'),
      lk('parent', 'aiko', 'kenji'),
      lk('descendant', 'kenji', 'ryo', '~1000 years later'),
      lk('sibling', 'ryo', 'ren'),
      lk('pet', 'ren', 'obake'),
      lk('ally', 'hiro', 'samurai'),
    ],
  };

  it('puts a time-skip descendant two rows down, leaving a labelled gap', () => {
    const L = layoutFamilyTree(kaneko);
    expect(L.generations.get('kenji')).toBe(1);
    expect(L.generations.get('ryo')).toBe(3);
    expect(L.generations.get('ren')).toBe(3); // sibling aligned
    expect(L.skipRows).toEqual([{ row: 2, label: '~1000 years later' }]);
    expect(L.rowEras.get(0)).toBe('Heian era');
    expect(L.rowEras.get(3)).toBe('Modern day');
  });

  it('places pets and allies on the same row as their person', () => {
    const g = computeGenerations(kaneko);
    expect(g.get('obake')).toBe(g.get('ren'));
    expect(g.get('samurai')).toBe(g.get('hiro'));
  });

  it('rejects time-skip cycles and self links', () => {
    expect(validateFamilyLink(kaneko, { kind: 'descendant', from: 'ryo', to: 'hiro' })).toEqual({ ok: false, reason: 'cycle' });
    expect(validateFamilyLink(kaneko, { kind: 'pet', from: 'ren', to: 'ren' })).toEqual({ ok: false, reason: 'self-link' });
    expect(validateFamilyLink(kaneko, { kind: 'sibling', from: 'hiro', to: 'ryo' })).toEqual({ ok: false, reason: 'ancestor-sibling' });
    expect(validateFamilyLink(kaneko, { kind: 'sibling', from: 'ren', to: 'ryo' })).toEqual({ ok: false, reason: 'duplicate' });
    expect(validateFamilyTree(kaneko)).toEqual([]);
  });
});
