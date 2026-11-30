import { describe, expect, it } from 'vitest';
import {
  CanvasNodeSchema,
  ENTITY_META,
  ENTITY_TYPES,
  FIELD_DEFS,
  WorldDocSchema,
  createEntity,
  createWorldDoc,
} from '@/lib/schemas/entities';

describe('entity schemas', () => {
  it('defines all node types (original nine plus species, food, map)', () => {
    expect([...ENTITY_TYPES].sort()).toEqual(
      ['character', 'custom', 'event', 'faction', 'familyTree', 'item', 'location', 'magicSystem', 'world', 'species', 'food', 'map'].sort(),
    );
  });

  it('marks Character, Magic System, Event and Species as card-rendered', () => {
    const cards = ENTITY_TYPES.filter((t) => ENTITY_META[t].card);
    expect(cards.sort()).toEqual(['character', 'event', 'magicSystem', 'species']);
  });

  it.each(ENTITY_TYPES)('creates a valid %s with defaults for every inspector field', (type) => {
    const e = createEntity(type, 'id1');
    expect(e.type).toBe(type);
    expect(e.name).toBe(ENTITY_META[type].defaultName);
    expect(e.customFields).toEqual([]);
    for (const f of FIELD_DEFS[type]) expect(e).toHaveProperty(f.key);
  });

  it('rejects a node whose id does not match its entity', () => {
    const data = createEntity('character', 'a');
    expect(CanvasNodeSchema.safeParse({ id: 'b', type: 'character', position: { x: 0, y: 0 }, data }).success).toBe(false);
    expect(CanvasNodeSchema.safeParse({ id: 'a', type: 'character', position: { x: 0, y: 0 }, data }).success).toBe(true);
  });

  it('validates an empty world document', () => {
    expect(WorldDocSchema.parse(createWorldDoc('w', 'Test')).nodes).toEqual([]);
  });
});
