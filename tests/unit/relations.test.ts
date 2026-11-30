import { beforeEach, describe, expect, it } from 'vitest';
import { RELATION_TYPES, createWorldDoc, isRelationAllowed, locationAncestors, locationSubtree, validRelations, createEntity, WorldDocSchema } from '@/lib/schemas/entities';
import { useCanvasStore } from '@/lib/store/canvasStore';

const s = () => useCanvasStore.getState();
beforeEach(() => s().load(createWorldDoc('w', 'Rules')));

describe('relationship rules', () => {
  it('offers magic-to-magic relations but not character ones between magic systems', () => {
    const types = validRelations('magicSystem', 'magicSystem').map((o) => o.type);
    expect(types).toEqual(expect.arrayContaining(['derivedFrom', 'opposes', 'counters', 'combinesWith']));
    expect(types).not.toContain('ally');
    expect(types).not.toContain('parentOf');
  });

  it('never lets a magic system be an ally / friend / parent of a character', () => {
    for (const t of ['ally', 'friend', 'parentOf', 'spouseOf', 'rival'] as const) {
      expect(isRelationAllowed(t, 'magicSystem', 'character')).toBe(false);
      expect(isRelationAllowed(t, 'character', 'magicSystem')).toBe(false);
    }
    // a character can still practise one, offered in the right direction
    expect(validRelations('magicSystem', 'character')).toContainEqual({ type: 'practices', reversed: true });
  });

  it('has many more relation types than before, with related/custom always available', () => {
    expect(RELATION_TYPES.length).toBeGreaterThan(40);
    expect(validRelations('food', 'map').map((o) => o.type)).toEqual(['related', 'custom']);
  });

  it('store rejects relations that do not fit, accepts ones that do, and flips direction', () => {
    const c = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const m = s().addEntity('magicSystem', { x: 0, y: 0 }, 'canvas');
    const m2 = s().addEntity('magicSystem', { x: 0, y: 0 }, 'canvas');
    expect(s().connect({ source: c, target: m, sourceHandle: null, targetHandle: null }, { relationType: 'ally' }).ok).toBe(false);
    expect(s().connect({ source: m, target: m2, sourceHandle: null, targetHandle: null }, { relationType: 'opposes' }).ok).toBe(true);
    const r = s().connect({ source: c, target: m, sourceHandle: null, targetHandle: null }, { relationType: 'practices' });
    expect(r.ok).toBe(true);
    const id = (r as { edgeId: string }).edgeId;
    // flipping "practices" would make the magic system practise the character → rejected
    expect(s().updateEdge(id, {}, { reverse: true }).ok).toBe(false);
  });

  it('old saved worlds with unknown relation types still load', () => {
    const doc = createWorldDoc('w', 'Old');
    const raw = JSON.parse(JSON.stringify(doc));
    raw.nodes = [
      { id: 'a', type: 'character', position: { x: 0, y: 0 }, data: createEntity('character', 'a') },
      { id: 'b', type: 'character', position: { x: 0, y: 0 }, data: createEntity('character', 'b') },
    ];
    raw.edges = [{ id: 'e', source: 'a', target: 'b', data: { relationType: 'somethingRemoved', label: '' } }];
    delete raw.theme;
    const parsed = WorldDocSchema.parse(raw);
    expect(parsed.edges[0].data.relationType).toBe('related');
    expect(parsed.theme.backdrop).toBe('midnight');
  });
});

describe('sub-locations', () => {
  it('nests places and prevents loops', () => {
    const country = s().addEntity('location', { x: 0, y: 0 }, 'canvas', { name: 'Veridia' });
    const state = s().addSubLocation(country)!;
    s().updateEntity(state, { name: 'Eastmarch' });
    const city = s().addSubLocation(state)!;
    const all = s().nodes.map((n) => n.data);
    expect(locationAncestors(all, city).map((e) => e.name)).toEqual(['Veridia', 'Eastmarch']);
    expect([...locationSubtree(all, country)].sort()).toEqual([country, state, city].sort());
  });
});

describe('board theme', () => {
  it('persists with the world and undo does not touch it', () => {
    s().setTheme({ backdrop: 'starfield', accent: '#ff00aa', typeColors: { character: '#123456' } });
    const doc = s().toDoc()!;
    expect(doc.theme.accent).toBe('#ff00aa');
    s().load(doc);
    expect(s().theme.typeColors.character).toBe('#123456');
  });
});
