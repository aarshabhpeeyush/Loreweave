/** A small demo world so first-time users see every node type in action. */
import { nanoid } from 'nanoid';
import { createEntity, createWorldDoc, type Entity, type RelationType, type WorldDoc } from '@/lib/schemas/entities';

export function buildSampleWorld(): WorldDoc {
  const doc = createWorldDoc(nanoid(12), 'The Shattered Isles');
  const nodes: WorldDoc['nodes'] = [];
  const edges: WorldDoc['edges'] = [];
  const add = (e: Entity, x: number, y: number) => {
    nodes.push({ id: e.id, type: e.type, position: { x, y }, data: e });
    return e.id;
  };
  const link = (source: string, target: string, relationType: RelationType, label = '') =>
    edges.push({ id: `e_${nanoid(10)}`, source, target, sourceHandle: null, targetHandle: null, type: 'relation', data: { relationType, label } });

  const world = add(
    createEntity('world', nanoid(12), {
      name: 'The Shattered Isles',
      tagline: 'An archipelago born from a broken moon',
      genre: 'Maritime fantasy',
      era: 'Age of Tides',
      summary: 'Seven islands drift on currents of starlight. Whoever controls the tides controls trade, war and memory.',
    }),
    0,
    0,
  );
  const port = add(
    createEntity('location', nanoid(12), { name: 'Port Veyl', tagline: 'Lantern-lit harbour city', region: 'Inner Ring', climate: 'Foggy, temperate', governingFaction: 'The Tide Court' }),
    -420,
    260,
  );
  const court = add(
    createEntity('faction', nanoid(12), { name: 'The Tide Court', tagline: 'Keepers of the moon-shards', ideology: 'Order through scarcity', leader: 'Queen Isolde', headquarters: 'Port Veyl' }),
    -60,
    300,
  );
  const isolde = add(
    createEntity('character', nanoid(12), {
      name: 'Isolde Marrow',
      tagline: 'The queen who never sleeps',
      role: 'Tide Queen',
      species: 'Human',
      status: 'alive',
      affiliations: ['The Tide Court'],
      tags: ['royalty', 'tidecaller'],
      body: '<p>Isolde bargained her dreams to the moon-shards in exchange for command of the tides.</p>',
    }),
    -420,
    520,
  );
  const ren = add(
    createEntity('character', nanoid(12), { name: 'Ren Castellan', tagline: 'Smuggler with a stolen shard', role: 'Smuggler', species: 'Half-selkie', status: 'missing', tags: ['rogue'] }),
    -40,
    560,
  );
  const tidecalling = add(
    createEntity('magicSystem', nanoid(12), {
      name: 'Tidecalling',
      tagline: 'Bend water by surrendering memories',
      source: 'Moon-shards',
      cost: 'Each working erases a memory of the caster’s choosing.',
      limits: 'Only works within sight of the sea.',
      practitioners: ['Isolde Marrow', 'Shard-priests'],
      expanded: true,
    }),
    340,
    260,
  );
  const sundering = add(
    createEntity('event', nanoid(12), {
      name: 'The Sundering',
      tagline: 'The night the moon fell',
      date: 'Year 0 of the Age of Tides',
      participants: ['The old gods'],
      consequences: 'The continent shattered into the Isles; moon-shards scattered across the sea floor.',
    }),
    360,
    -40,
  );
  const crown = add(
    createEntity('item', nanoid(12), { name: 'The Brine Crown', tagline: 'Forged from the largest shard', rarity: 'Unique', owner: 'Isolde Marrow', powers: 'Lets the wearer hear every tide.' }),
    -780,
    520,
  );
  const tree = createEntity('familyTree', nanoid(12), { name: 'House Marrow', house: 'Marrow' });
  const [a, b, c, d, e2] = ['Aldric Marrow', 'Seraphine Vey', 'Isolde Marrow', 'Corin Marrow', 'Lys Marrow'].map((name) => ({
    id: `m_${nanoid(8)}`,
    name,
    born: '',
    died: '',
    characterId: null as string | null,
  }));
  c.characterId = isolde;
  tree.members = [a, b, c, d, e2];
  tree.links = [
    { id: `l_${nanoid(8)}`, kind: 'spouse', from: a.id, to: b.id },
    { id: `l_${nanoid(8)}`, kind: 'parent', from: a.id, to: c.id },
    { id: `l_${nanoid(8)}`, kind: 'parent', from: b.id, to: c.id },
    { id: `l_${nanoid(8)}`, kind: 'parent', from: a.id, to: d.id },
    { id: `l_${nanoid(8)}`, kind: 'parent', from: b.id, to: d.id },
    { id: `l_${nanoid(8)}`, kind: 'parent', from: c.id, to: e2.id },
  ];
  const treeId = add(tree, -900, 120);
  const custom = add(createEntity('custom', nanoid(12), { name: 'Selkish', kindLabel: 'Language', tagline: 'Spoken only underwater' }), 340, 640);

  link(port, world, 'locatedIn');
  link(court, port, 'locatedIn', 'rules from');
  link(isolde, court, 'leads');
  link(ren, isolde, 'rival', 'stole from');
  link(isolde, tidecalling, 'practices');
  link(sundering, tidecalling, 'created');
  link(isolde, crown, 'owns');
  link(treeId, isolde, 'related', 'lineage');
  link(ren, custom, 'related', 'speaks');

  return { ...doc, nodes, edges };
}
