/** A small demo world so first-time users see every node type in action. */
import { nanoid } from 'nanoid';
import {
  createEntity,
  createWorldDoc,
  type Entity,
  type FamilyLink,
  type FamilyMember,
  type MapElement,
  type RelationType,
  type WorldDoc,
} from '@/lib/schemas/entities';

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
  const inner = add(
    createEntity('location', nanoid(12), { name: 'The Inner Ring', kind: 'Region', parentId: world, tagline: 'The calm heart of the Isles', climate: 'Temperate' }),
    -420,
    200,
  );
  const port = add(
    createEntity('location', nanoid(12), {
      name: 'Port Veyl',
      kind: 'City',
      parentId: inner,
      tagline: 'Lantern-lit harbour city',
      climate: 'Foggy, temperate',
      governingFaction: 'The Tide Court',
    }),
    -560,
    420,
  );
  const market = add(
    createEntity('location', nanoid(12), { name: 'Lantern Market', kind: 'District', parentId: port, tagline: 'Never closes, never sleeps' }),
    -760,
    600,
  );
  const court = add(
    createEntity('faction', nanoid(12), { name: 'The Tide Court', tagline: 'Keepers of the moon-shards', ideology: 'Order through scarcity', leader: 'Queen Isolde', headquarters: 'Port Veyl' }),
    -60,
    300,
  );
  const selkie = add(
    createEntity('species', nanoid(12), {
      name: 'Selkie',
      tagline: 'Seal by day, sailor by night',
      classification: 'Sapient',
      habitat: 'Cold coasts of the Isles',
      diet: 'Fish, kelp, sweet bread',
      lifespan: '~300 years',
      traits: ['shapeshifter', 'sea-sense'],
    }),
    320,
    600,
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
    -320,
    560,
  );
  const ren = add(
    createEntity('character', nanoid(12), {
      name: 'Ren Castellan',
      tagline: 'Smuggler with a stolen shard',
      role: 'Smuggler',
      speciesId: selkie,
      status: 'missing',
      tags: ['rogue'],
    }),
    20,
    580,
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
    200,
  );
  const deepsong = add(
    createEntity('magicSystem', nanoid(12), { name: 'Deepsong', tagline: 'The selkies’ older, wilder tide-magic', source: 'Whale-song' }),
    700,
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
    380,
    -120,
  );
  const crown = add(
    createEntity('item', nanoid(12), { name: 'The Brine Crown', tagline: 'Forged from the largest shard', rarity: 'Unique', owner: 'Isolde Marrow', powers: 'Lets the wearer hear every tide.' }),
    -680,
    800,
  );
  const bread = add(
    createEntity('food', nanoid(12), { name: 'Kelp Honeybread', tagline: 'Sweet, salty, sticky', cuisine: 'Port Veyl', ingredients: ['kelp flour', 'sea-honey', 'salt'], taste: 'Sweet and briny', significance: 'Left on doorsteps to thank selkie neighbours.' }),
    -60,
    820,
  );

  // Family tree with two eras and a time skip.
  const m = (name: string, era: string, role: FamilyMember['role'] = 'family'): FamilyMember => ({
    id: `m_${nanoid(8)}`,
    name,
    born: '',
    died: '',
    role,
    era,
    characterId: null,
  });
  const a = m('Aldric Marrow', 'Age of Embers');
  const b = m('Seraphine Vey', 'Age of Embers');
  const c = m('Corin Marrow', 'Age of Embers');
  const hound = m('Ash (wolfhound)', 'Age of Embers', 'pet');
  const d = m('Isolde Marrow', 'Age of Tides');
  const e = m('Lys Marrow', 'Age of Tides');
  const knight = m('Ser Odo', 'Age of Tides', 'ally');
  d.characterId = isolde;
  const L = (kind: FamilyLink['kind'], from: FamilyMember, to: FamilyMember, label = ''): FamilyLink => ({ id: `l_${nanoid(8)}`, kind, from: from.id, to: to.id, label });
  const tree = createEntity('familyTree', nanoid(12), {
    name: 'House Marrow',
    house: 'Marrow',
    members: [a, b, c, hound, d, e, knight],
    links: [L('spouse', a, b), L('parent', a, c), L('parent', b, c), L('pet', c, hound), L('descendant', c, d, '~400 years later'), L('sibling', d, e), L('ally', d, knight)],
  });
  const treeId = add(tree, -1120, 60);
  const custom = add(createEntity('custom', nanoid(12), { name: 'Selkish', kindLabel: 'Language', tagline: 'Spoken only underwater' }), 700, 640);

  const mapEls: MapElement[] = [
    { id: 'a1', kind: 'area', terrain: 'land', points: [300, 300, 420, 220, 600, 240, 720, 330, 700, 480, 560, 560, 380, 520, 290, 420] },
    { id: 'a2', kind: 'area', terrain: 'forest', points: [430, 300, 540, 280, 600, 340, 520, 400, 440, 370] },
    { id: 'a3', kind: 'area', terrain: 'land', points: [900, 520, 1060, 470, 1200, 560, 1150, 700, 960, 700] },
    { id: 'a4', kind: 'area', terrain: 'snow', points: [1100, 160, 1280, 120, 1380, 220, 1240, 290] },
    { id: 's1', kind: 'stroke', brush: 'river', color: '#3a7ca5', width: 6, points: [600, 270, 580, 360, 620, 430, 600, 520] },
    { id: 's2', kind: 'stroke', brush: 'road', color: '#7a5c3a', width: 4, points: [380, 450, 480, 470, 600, 470] },
    { id: 't1', kind: 'stamp', icon: 'mountain', x: 660, y: 400, size: 1 },
    { id: 't2', kind: 'stamp', icon: 'capital', x: 400, y: 450, size: 1 },
    { id: 't3', kind: 'stamp', icon: 'ship', x: 820, y: 420, size: 1.2 },
    { id: 't4', kind: 'stamp', icon: 'compass', x: 1450, y: 860, size: 1.4 },
    { id: 'l1', kind: 'label', text: 'The Inner Ring', x: 500, y: 200, size: 40, color: '#f4efe2' },
    { id: 'p1', kind: 'pin', x: 400, y: 420, entityId: port, text: '' },
  ];
  const map = add(createEntity('map', nanoid(12), { name: 'Chart of the Isles', paper: 'ocean', elements: mapEls }), 760, -140);

  link(court, port, 'controls', 'rules from');
  link(isolde, court, 'leads');
  link(ren, isolde, 'rival', 'stole from');
  link(isolde, tidecalling, 'practices');
  link(tidecalling, deepsong, 'derivedFrom');
  link(selkie, deepsong, 'practices');
  link(sundering, tidecalling, 'related', 'gave rise to');
  link(isolde, crown, 'owns');
  link(treeId, isolde, 'lineageOf');
  link(selkie, custom, 'related', 'speaks');
  link(selkie, bread, 'eats');
  link(map, inner, 'depicts');
  void market;

  return { ...doc, nodes, edges, theme: { ...doc.theme, backdrop: 'ocean', pattern: 'dots', patternColor: '#1d5270', accent: '#50c4d0', cardStyle: 'glass', font: 'serif' } };
}
