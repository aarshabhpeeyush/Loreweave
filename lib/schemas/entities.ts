/**
 * Zod schemas for every entity, relation and world document.
 * This file is the single source of truth: types, defaults, inspector fields,
 * relationship rules, board themes, persistence validation and import/export
 * all derive from it.
 */
import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Entity types                                                        */
/* ------------------------------------------------------------------ */

export const ENTITY_TYPES = [
  'world',
  'location',
  'character',
  'species',
  'magicSystem',
  'event',
  'familyTree',
  'faction',
  'item',
  'food',
  'map',
  'custom',
] as const;

export const EntityTypeSchema = z.enum(ENTITY_TYPES);
export type EntityType = z.infer<typeof EntityTypeSchema>;

export interface EntityTypeMeta {
  label: string;
  plural: string;
  color: string;
  /** Rendered as a card with collapsed + expanded views. */
  card: boolean;
  defaultName: string;
}

export const ENTITY_META: Record<EntityType, EntityTypeMeta> = {
  world: { label: 'World', plural: 'Worlds', color: '#c9a45c', card: false, defaultName: 'New World' },
  location: { label: 'Location', plural: 'Locations', color: '#4fb286', card: false, defaultName: 'New Location' },
  character: { label: 'Character', plural: 'Characters', color: '#5b9cf0', card: true, defaultName: 'New Character' },
  species: { label: 'Creature / Species', plural: 'Creatures & Species', color: '#8fc45a', card: true, defaultName: 'New Species' },
  magicSystem: { label: 'Magic System', plural: 'Magic Systems', color: '#b07cf0', card: true, defaultName: 'New Magic System' },
  event: { label: 'Event', plural: 'Events', color: '#f0845b', card: true, defaultName: 'New Event' },
  familyTree: { label: 'Family Tree', plural: 'Family Trees', color: '#e0c050', card: false, defaultName: 'New Family Tree' },
  faction: { label: 'Faction', plural: 'Factions', color: '#e05b7a', card: false, defaultName: 'New Faction' },
  item: { label: 'Item', plural: 'Items', color: '#50c4d0', card: false, defaultName: 'New Item' },
  food: { label: 'Food', plural: 'Food', color: '#f0b05b', card: false, defaultName: 'New Dish' },
  map: { label: 'Map', plural: 'Maps', color: '#d8b27a', card: false, defaultName: 'New Map' },
  custom: { label: 'Custom', plural: 'Custom', color: '#9aa3b5', card: false, defaultName: 'New Entry' },
};

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

export const CustomFieldSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  value: z.string(),
});
export type CustomField = z.infer<typeof CustomFieldSchema>;

const baseFields = {
  id: z.string().min(1),
  name: z.string(),
  tagline: z.string().default(''),
  tags: z.array(z.string()).default([]),
  /** Id of an image in the local asset store (portrait, map, cover art). */
  imageId: z.string().nullable().default(null),
  /** Rich-text body (TipTap HTML). */
  body: z.string().default(''),
  /** User-defined extra fields. */
  customFields: z.array(CustomFieldSchema).default([]),
  /** Card view state (expanded detail vs collapsed). */
  expanded: z.boolean().default(false),
  createdAt: z.number(),
  updatedAt: z.number(),
};

export const CHARACTER_STATUSES = ['alive', 'dead', 'missing', 'unknown'] as const;
export const LOCATION_KINDS = ['Continent', 'Country', 'Kingdom', 'State', 'Province', 'Region', 'City', 'Town', 'Village', 'District', 'Landmark', 'Building', 'Room'] as const;
export const SPECIES_KINDS = ['Sapient', 'Beast', 'Monster', 'Spirit', 'Yokai', 'Plant', 'Construct', 'Other'] as const;

/* ------------------------------------------------------------------ */
/* Family tree                                                         */
/* ------------------------------------------------------------------ */

export const FAMILY_ROLES = ['family', 'ally', 'pet'] as const;
export type FamilyRole = (typeof FAMILY_ROLES)[number];

export const FamilyMemberSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  born: z.string().default(''),
  died: z.string().default(''),
  /** family = blood/marriage; ally and pet hang off a family member. */
  role: z.enum(FAMILY_ROLES).default('family'),
  /** Era label, e.g. "Heian era" or "Modern day". */
  era: z.string().default(''),
  /** Optional link to a Character / Species entity on the main canvas. */
  characterId: z.string().nullable().default(null),
});
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;

export const FAMILY_LINK_KINDS = ['parent', 'spouse', 'sibling', 'descendant', 'ally', 'pet'] as const;
export type FamilyLinkKind = (typeof FAMILY_LINK_KINDS)[number];

export const FAMILY_LINK_META: Record<FamilyLinkKind, { label: string; color: string; hint: string }> = {
  parent: { label: 'Parent → child', color: '#e0c050', hint: 'from is the parent of to' },
  spouse: { label: 'Spouses', color: '#e07cc0', hint: 'married / partners' },
  sibling: { label: 'Siblings', color: '#7cb0e0', hint: 'brothers / sisters' },
  descendant: { label: 'Time skip (descendant)', color: '#c9a45c', hint: 'to is a distant descendant of from' },
  ally: { label: 'Ally', color: '#4fb286', hint: 'friend, retainer, sworn ally' },
  pet: { label: 'Pet / companion', color: '#c08a50', hint: 'from owns or is bonded to to' },
};

export const FamilyLinkSchema = z.object({
  id: z.string().min(1),
  /**
   * parent: `from` is the parent of `to`.
   * descendant: `to` descends from `from` across skipped generations.
   * pet: `from` is the owner of `to`.
   * spouse / sibling / ally: undirected.
   */
  kind: z.enum(FAMILY_LINK_KINDS),
  from: z.string().min(1),
  to: z.string().min(1),
  /** Optional note, e.g. "~1000 years later". */
  label: z.string().default(''),
});
export type FamilyLink = z.infer<typeof FamilyLinkSchema>;

/* ------------------------------------------------------------------ */
/* Maps                                                                */
/* ------------------------------------------------------------------ */

export const MAP_BRUSHES = ['coast', 'river', 'road', 'border', 'wall', 'pen'] as const;
export const MAP_TERRAINS = ['land', 'grass', 'forest', 'desert', 'snow', 'swamp', 'mountains', 'water', 'lava'] as const;
export const MAP_STAMPS = [
  'mountain',
  'hills',
  'tree',
  'forest',
  'city',
  'capital',
  'village',
  'castle',
  'tower',
  'temple',
  'torii',
  'cave',
  'port',
  'ship',
  'ruins',
  'volcano',
  'danger',
  'compass',
] as const;
export const MAP_PAPERS = ['ocean', 'parchment', 'blank', 'night'] as const;

const pts = z.array(z.number());
export const MapElementSchema = z.discriminatedUnion('kind', [
  z.object({ id: z.string(), kind: z.literal('stroke'), brush: z.enum(MAP_BRUSHES), color: z.string(), width: z.number(), points: pts }),
  z.object({ id: z.string(), kind: z.literal('area'), terrain: z.enum(MAP_TERRAINS), points: pts }),
  z.object({ id: z.string(), kind: z.literal('stamp'), icon: z.enum(MAP_STAMPS), x: z.number(), y: z.number(), size: z.number().default(1) }),
  z.object({ id: z.string(), kind: z.literal('label'), text: z.string(), x: z.number(), y: z.number(), size: z.number().default(28), color: z.string().default('#2b2115') }),
  z.object({ id: z.string(), kind: z.literal('pin'), x: z.number(), y: z.number(), entityId: z.string().nullable().default(null), text: z.string().default('') }),
]);
export type MapElement = z.infer<typeof MapElementSchema>;
export type MapStamp = (typeof MAP_STAMPS)[number];
export type MapTerrain = (typeof MAP_TERRAINS)[number];
export type MapBrush = (typeof MAP_BRUSHES)[number];
export type MapPaper = (typeof MAP_PAPERS)[number];

export const MAP_WIDTH = 1600;
export const MAP_HEIGHT = 1000;

/* ------------------------------------------------------------------ */
/* Entity schemas                                                      */
/* ------------------------------------------------------------------ */

export const WorldEntitySchema = z.object({
  ...baseFields,
  type: z.literal('world'),
  genre: z.string().default(''),
  era: z.string().default(''),
  summary: z.string().default(''),
});

export const LocationEntitySchema = z.object({
  ...baseFields,
  type: z.literal('location'),
  /** Containing location (country → state → city). */
  parentId: z.string().nullable().default(null),
  kind: z.string().default(''),
  region: z.string().default(''),
  climate: z.string().default(''),
  governingFaction: z.string().default(''),
});

export const CharacterEntitySchema = z.object({
  ...baseFields,
  type: z.literal('character'),
  role: z.string().default(''),
  status: z.enum(CHARACTER_STATUSES).default('alive'),
  /** Link to a Species entity. */
  speciesId: z.string().nullable().default(null),
  /** Legacy free-text species (shown when no species entity is linked). */
  species: z.string().default(''),
  affiliations: z.array(z.string()).default([]),
});

export const SpeciesEntitySchema = z.object({
  ...baseFields,
  type: z.literal('species'),
  classification: z.string().default(''),
  habitat: z.string().default(''),
  diet: z.string().default(''),
  lifespan: z.string().default(''),
  abilities: z.string().default(''),
  traits: z.array(z.string()).default([]),
});

export const MagicSystemEntitySchema = z.object({
  ...baseFields,
  type: z.literal('magicSystem'),
  source: z.string().default(''),
  cost: z.string().default(''),
  limits: z.string().default(''),
  practitioners: z.array(z.string()).default([]),
});

export const EventEntitySchema = z.object({
  ...baseFields,
  type: z.literal('event'),
  date: z.string().default(''),
  participants: z.array(z.string()).default([]),
  consequences: z.string().default(''),
});

export const FamilyTreeEntitySchema = z.object({
  ...baseFields,
  type: z.literal('familyTree'),
  house: z.string().default(''),
  members: z.array(FamilyMemberSchema).default([]),
  links: z.array(FamilyLinkSchema).default([]),
});

export const FactionEntitySchema = z.object({
  ...baseFields,
  type: z.literal('faction'),
  ideology: z.string().default(''),
  leader: z.string().default(''),
  headquarters: z.string().default(''),
});

export const ItemEntitySchema = z.object({
  ...baseFields,
  type: z.literal('item'),
  rarity: z.string().default(''),
  owner: z.string().default(''),
  powers: z.string().default(''),
});

export const FoodEntitySchema = z.object({
  ...baseFields,
  type: z.literal('food'),
  cuisine: z.string().default(''),
  ingredients: z.array(z.string()).default([]),
  taste: z.string().default(''),
  significance: z.string().default(''),
});

export const MapEntitySchema = z.object({
  ...baseFields,
  type: z.literal('map'),
  paper: z.enum(MAP_PAPERS).default('ocean'),
  elements: z.array(MapElementSchema).default([]),
});

export const CustomEntitySchema = z.object({
  ...baseFields,
  type: z.literal('custom'),
  kindLabel: z.string().default(''),
});

export const EntitySchema = z.discriminatedUnion('type', [
  WorldEntitySchema,
  LocationEntitySchema,
  CharacterEntitySchema,
  SpeciesEntitySchema,
  MagicSystemEntitySchema,
  EventEntitySchema,
  FamilyTreeEntitySchema,
  FactionEntitySchema,
  ItemEntitySchema,
  FoodEntitySchema,
  MapEntitySchema,
  CustomEntitySchema,
]);

export type Entity = z.infer<typeof EntitySchema>;
export type EntityOf<T extends EntityType> = Extract<Entity, { type: T }>;
export type CharacterEntity = EntityOf<'character'>;
export type SpeciesEntity = EntityOf<'species'>;
export type MagicSystemEntity = EntityOf<'magicSystem'>;
export type EventEntity = EntityOf<'event'>;
export type LocationEntity = EntityOf<'location'>;
export type WorldEntity = EntityOf<'world'>;
export type FamilyTreeEntity = EntityOf<'familyTree'>;
export type FoodEntity = EntityOf<'food'>;
export type MapEntity = EntityOf<'map'>;

/* ------------------------------------------------------------------ */
/* Inspector field definitions (derived UI metadata)                   */
/* ------------------------------------------------------------------ */

/**
 * text / textarea / select / list: plain values.
 * combo: free text with suggestions.
 * ref: id of another entity of one of `refTypes`.
 */
export type FieldKind = 'text' | 'textarea' | 'select' | 'list' | 'combo' | 'ref';
export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  options?: readonly string[];
  refTypes?: readonly EntityType[];
  placeholder?: string;
}

export const FIELD_DEFS: Record<EntityType, FieldDef[]> = {
  world: [
    { key: 'genre', label: 'Genre', kind: 'text', placeholder: 'High fantasy, space opera…' },
    { key: 'era', label: 'Era', kind: 'text' },
    { key: 'summary', label: 'Summary', kind: 'textarea' },
  ],
  location: [
    { key: 'kind', label: 'Kind of place', kind: 'combo', options: LOCATION_KINDS, placeholder: 'Country, state, city…' },
    { key: 'parentId', label: 'Part of', kind: 'ref', refTypes: ['location', 'world'] },
    { key: 'region', label: 'Region', kind: 'text' },
    { key: 'climate', label: 'Climate', kind: 'text' },
    { key: 'governingFaction', label: 'Governing faction', kind: 'text' },
  ],
  character: [
    { key: 'role', label: 'Role', kind: 'text', placeholder: 'Exiled queen, smuggler…' },
    { key: 'status', label: 'Status', kind: 'select', options: CHARACTER_STATUSES },
    { key: 'speciesId', label: 'Species', kind: 'ref', refTypes: ['species'] },
    { key: 'affiliations', label: 'Affiliations', kind: 'list', placeholder: 'Comma separated' },
  ],
  species: [
    { key: 'classification', label: 'Classification', kind: 'combo', options: SPECIES_KINDS },
    { key: 'habitat', label: 'Habitat', kind: 'text' },
    { key: 'diet', label: 'Diet', kind: 'text' },
    { key: 'lifespan', label: 'Lifespan', kind: 'text' },
    { key: 'abilities', label: 'Abilities', kind: 'textarea' },
    { key: 'traits', label: 'Traits', kind: 'list', placeholder: 'Comma separated' },
  ],
  magicSystem: [
    { key: 'source', label: 'Source', kind: 'text', placeholder: 'Where the power comes from' },
    { key: 'cost', label: 'Cost', kind: 'textarea' },
    { key: 'limits', label: 'Limits', kind: 'textarea' },
    { key: 'practitioners', label: 'Practitioners', kind: 'list', placeholder: 'Comma separated' },
  ],
  event: [
    { key: 'date', label: 'Date', kind: 'text', placeholder: 'Year 312 of the Third Age' },
    { key: 'participants', label: 'Participants', kind: 'list', placeholder: 'Comma separated' },
    { key: 'consequences', label: 'Consequences', kind: 'textarea' },
  ],
  familyTree: [{ key: 'house', label: 'House / lineage', kind: 'text' }],
  faction: [
    { key: 'ideology', label: 'Ideology', kind: 'textarea' },
    { key: 'leader', label: 'Leader', kind: 'text' },
    { key: 'headquarters', label: 'Headquarters', kind: 'text' },
  ],
  item: [
    { key: 'rarity', label: 'Rarity', kind: 'text' },
    { key: 'owner', label: 'Owner', kind: 'text' },
    { key: 'powers', label: 'Powers', kind: 'textarea' },
  ],
  food: [
    { key: 'cuisine', label: 'Cuisine / origin', kind: 'text' },
    { key: 'ingredients', label: 'Ingredients', kind: 'list', placeholder: 'Comma separated' },
    { key: 'taste', label: 'Taste', kind: 'text' },
    { key: 'significance', label: 'Cultural meaning', kind: 'textarea' },
  ],
  map: [],
  custom: [{ key: 'kindLabel', label: 'Kind', kind: 'text', placeholder: 'Language, deity, ship…' }],
};

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

type Ends = readonly EntityType[] | 'any';

export interface RelationRule {
  label: string;
  color: string;
  group: 'People' | 'Groups' | 'Places' | 'Magic' | 'Things' | 'History' | 'Creatures' | 'General';
  from: Ends;
  to: Ends;
  /** Reads the same both ways (ally, sibling…). */
  symmetric?: boolean;
}

const C = ['character'] as const;
const CF = ['character', 'faction'] as const;
const PLACE = ['location', 'world'] as const;

/**
 * Relationship catalogue. `from`/`to` limit which entity types a relation can
 * join — e.g. "ally of" only joins characters and factions, while magic systems
 * get "derived from", "opposes" and so on.
 */
export const RELATIONS = {
  // People
  ally: { label: 'ally of', color: '#4fb286', group: 'People', from: CF, to: CF, symmetric: true },
  friend: { label: 'friend of', color: '#6fd0a0', group: 'People', from: C, to: C, symmetric: true },
  rival: { label: 'rival of', color: '#e0a050', group: 'People', from: CF, to: CF, symmetric: true },
  enemy: { label: 'enemy of', color: '#e05b5b', group: 'People', from: ['character', 'faction', 'species'], to: ['character', 'faction', 'species'], symmetric: true },
  loves: { label: 'loves', color: '#f07ca0', group: 'People', from: C, to: C },
  parentOf: { label: 'parent of', color: '#e0c050', group: 'People', from: C, to: C },
  siblingOf: { label: 'sibling of', color: '#c0a0e0', group: 'People', from: C, to: C, symmetric: true },
  spouseOf: { label: 'spouse of', color: '#e07cc0', group: 'People', from: C, to: C, symmetric: true },
  mentorOf: { label: 'mentor of', color: '#80b0f0', group: 'People', from: C, to: C },
  servesUnder: { label: 'serves', color: '#a0a8d0', group: 'People', from: C, to: CF },
  // Groups
  memberOf: { label: 'member of', color: '#5b9cf0', group: 'Groups', from: ['character', 'species'], to: ['faction'] },
  leads: { label: 'leads', color: '#e05b7a', group: 'Groups', from: C, to: ['faction', 'location'] },
  founded: { label: 'founded', color: '#e08aa0', group: 'Groups', from: CF, to: ['faction', 'location'] },
  vassalOf: { label: 'vassal of', color: '#c07890', group: 'Groups', from: ['faction', 'location'], to: ['faction', 'location'] },
  atWarWith: { label: 'at war with', color: '#d04040', group: 'Groups', from: ['faction', 'location'], to: ['faction', 'location'], symmetric: true },
  tradesWith: { label: 'trades with', color: '#c0b050', group: 'Groups', from: ['faction', 'location'], to: ['faction', 'location'], symmetric: true },
  controls: { label: 'controls', color: '#d07060', group: 'Groups', from: CF, to: ['location', 'item'] },
  // Places
  bornIn: { label: 'born in', color: '#60c0a0', group: 'Places', from: ['character', 'species'], to: ['location'] },
  livesIn: { label: 'lives in', color: '#50b090', group: 'Places', from: ['character', 'species', 'faction'], to: ['location'] },
  partOf: { label: 'part of', color: '#4fb286', group: 'Places', from: ['location'], to: PLACE },
  borders: { label: 'borders', color: '#70a080', group: 'Places', from: ['location'], to: ['location'], symmetric: true },
  locatedIn: { label: 'located in', color: '#50c4d0', group: 'Places', from: ['item', 'faction', 'location', 'food'], to: PLACE },
  nativeTo: { label: 'native to', color: '#8fc45a', group: 'Places', from: ['species', 'food', 'magicSystem', 'item'], to: PLACE },
  depicts: { label: 'map of', color: '#d8b27a', group: 'Places', from: ['map'], to: PLACE },
  // Magic
  practices: { label: 'practices', color: '#b07cf0', group: 'Magic', from: ['character', 'faction', 'species'], to: ['magicSystem'] },
  mastered: { label: 'mastered', color: '#c090ff', group: 'Magic', from: C, to: ['magicSystem'] },
  innateTo: { label: 'innate to', color: '#a070e0', group: 'Magic', from: ['magicSystem'], to: ['species', 'location'] },
  derivedFrom: { label: 'derived from', color: '#9a80e0', group: 'Magic', from: ['magicSystem'], to: ['magicSystem'] },
  opposes: { label: 'opposes', color: '#e06090', group: 'Magic', from: ['magicSystem'], to: ['magicSystem'], symmetric: true },
  counters: { label: 'counters', color: '#d070b0', group: 'Magic', from: ['magicSystem'], to: ['magicSystem'] },
  combinesWith: { label: 'combines with', color: '#b0a0f0', group: 'Magic', from: ['magicSystem'], to: ['magicSystem'], symmetric: true },
  empowers: { label: 'empowers', color: '#c0a0ff', group: 'Magic', from: ['magicSystem'], to: ['item', 'faction'] },
  // Things
  owns: { label: 'owns', color: '#50d090', group: 'Things', from: CF, to: ['item', 'species', 'location'] },
  wields: { label: 'wields', color: '#40c0b0', group: 'Things', from: C, to: ['item'] },
  created: { label: 'created', color: '#b07cf0', group: 'Things', from: CF, to: ['magicSystem', 'item', 'species', 'food', 'location', 'faction', 'event'] },
  madeFrom: { label: 'made from', color: '#d0a060', group: 'Things', from: ['food', 'item'], to: ['species', 'food', 'item'] },
  eats: { label: 'eats', color: '#f0b05b', group: 'Things', from: ['character', 'species', 'faction'], to: ['food', 'species'] },
  // History
  participatedIn: { label: 'took part in', color: '#f0845b', group: 'History', from: ['character', 'faction', 'species', 'item', 'magicSystem'], to: ['event'] },
  diedIn: { label: 'died in', color: '#c06050', group: 'History', from: C, to: ['event'] },
  tookPlaceIn: { label: 'took place in', color: '#e09a60', group: 'History', from: ['event'], to: PLACE },
  ledTo: { label: 'led to', color: '#f0a070', group: 'History', from: ['event'], to: ['event'] },
  causedBy: { label: 'caused by', color: '#e07050', group: 'History', from: ['event'], to: ['character', 'faction', 'magicSystem', 'species', 'item'] },
  // Creatures
  isA: { label: 'is a', color: '#8fc45a', group: 'Creatures', from: C, to: ['species'] },
  companionOf: { label: 'companion of', color: '#a0d070', group: 'Creatures', from: ['species', 'character'], to: C },
  preysOn: { label: 'preys on', color: '#c08040', group: 'Creatures', from: ['species'], to: ['species', 'character'] },
  lineageOf: { label: 'lineage of', color: '#e0c050', group: 'People', from: ['familyTree'], to: ['character', 'faction', 'location'] },
  // General (always available)
  related: { label: 'related to', color: '#7a8499', group: 'General', from: 'any', to: 'any', symmetric: true },
  custom: { label: 'custom…', color: '#9aa3b5', group: 'General', from: 'any', to: 'any' },
} satisfies Record<string, RelationRule>;

export type RelationType = keyof typeof RELATIONS;
export const RELATION_TYPES = Object.keys(RELATIONS) as RelationType[];
export const RelationTypeSchema = z.enum(RELATION_TYPES as [RelationType, ...RelationType[]]);
export const RELATION_META: Record<RelationType, RelationRule> = RELATIONS;

function endOk(ends: Ends, t: EntityType) {
  return ends === 'any' || ends.includes(t);
}

export interface RelationOption {
  type: RelationType;
  /** True when the relation reads target → source, so the edge should be flipped. */
  reversed: boolean;
}

/** Relations that make sense between a source and target of these types. Specific ones first. */
export function validRelations(source: EntityType, target: EntityType): RelationOption[] {
  const out: RelationOption[] = [];
  for (const type of RELATION_TYPES) {
    const r = RELATIONS[type] as RelationRule;
    if (r.from === 'any') continue;
    if (endOk(r.from, source) && endOk(r.to, target)) out.push({ type, reversed: false });
    else if (endOk(r.from, target) && endOk(r.to, source)) out.push({ type, reversed: true });
  }
  out.push({ type: 'related', reversed: false }, { type: 'custom', reversed: false });
  return out;
}

export function isRelationAllowed(type: RelationType, source: EntityType, target: EntityType): boolean {
  const r = RELATIONS[type] as RelationRule;
  return endOk(r.from, source) && endOk(r.to, target);
}

export const RelationDataSchema = z.object({
  // Unknown legacy types fall back to "related" instead of breaking a load.
  relationType: z.string().transform((v) => (v in RELATIONS ? (v as RelationType) : 'related')).default('related'),
  /** Free-text label; shown instead of the type label when set. */
  label: z.string().default(''),
});
export type RelationData = { relationType: RelationType; label: string };

export function relationDisplayLabel(data: RelationData): string {
  return data.label.trim() || (data.relationType === 'custom' ? 'custom' : RELATION_META[data.relationType].label);
}

/* ------------------------------------------------------------------ */
/* Board theme                                                         */
/* ------------------------------------------------------------------ */

export const BACKDROPS = ['midnight', 'parchment', 'starfield', 'ocean', 'forest', 'ember', 'arcane', 'sakura', 'slate', 'color', 'image'] as const;
export const PATTERNS = ['dots', 'lines', 'cross', 'none'] as const;
export const FONTS = ['serif', 'storybook', 'sans', 'rounded', 'handwritten', 'mono'] as const;
export const EDGE_STYLES = ['curved', 'straight', 'step'] as const;

export const ThemeSchema = z.object({
  backdrop: z.enum(BACKDROPS).default('midnight'),
  backdropColor: z.string().default('#0b0d12'),
  backdropImageId: z.string().nullable().default(null),
  /** Darkens an image backdrop so cards stay readable (0–0.9). */
  backdropDim: z.number().min(0).max(0.9).default(0.35),
  pattern: z.enum(PATTERNS).default('dots'),
  patternColor: z.string().default('#2a3040'),
  accent: z.string().default('#c9a45c'),
  cardStyle: z.enum(['solid', 'glass']).default('solid'),
  font: z.enum(FONTS).default('serif'),
  edgeStyle: z.enum(EDGE_STYLES).default('curved'),
  /** Per-type colour overrides. */
  typeColors: z.record(z.string(), z.string()).default({}),
});
export type BoardTheme = z.infer<typeof ThemeSchema>;
export const DEFAULT_THEME: BoardTheme = ThemeSchema.parse({});

/* ------------------------------------------------------------------ */
/* Canvas + world documents                                            */
/* ------------------------------------------------------------------ */

export const XYSchema = z.object({ x: z.number(), y: z.number() });

export const CanvasNodeSchema = z
  .object({
    id: z.string().min(1),
    type: EntityTypeSchema,
    position: XYSchema,
    data: EntitySchema,
  })
  .refine((n) => n.id === n.data.id && n.type === n.data.type, {
    message: 'node id/type must match its entity',
  });
export type CanvasNodeRecord = z.infer<typeof CanvasNodeSchema>;

export const CanvasEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().default(null),
  targetHandle: z.string().nullable().default(null),
  type: z.literal('relation').default('relation'),
  data: RelationDataSchema,
});
export type CanvasEdgeRecord = z.infer<typeof CanvasEdgeSchema>;

export const ViewportSchema = z.object({ x: z.number(), y: z.number(), zoom: z.number() });
export type Viewport = z.infer<typeof ViewportSchema>;

export const WorldDocSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string().default(''),
  schemaVersion: z.literal(1).default(1),
  createdAt: z.number(),
  updatedAt: z.number(),
  nodes: z.array(CanvasNodeSchema),
  edges: z.array(CanvasEdgeSchema),
  viewport: ViewportSchema.nullable().default(null),
  theme: ThemeSchema.default({}),
});
export type WorldDoc = z.infer<typeof WorldDocSchema>;

export const AssetSchema = z.object({
  id: z.string().min(1),
  worldId: z.string().min(1),
  name: z.string(),
  mime: z.string(),
  dataUrl: z.string().startsWith('data:'),
  createdAt: z.number(),
});
export type AssetRecord = z.infer<typeof AssetSchema>;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Ids of a location and everything nested under it (to prevent "part of" loops). */
export function locationSubtree(entities: Entity[], rootId: string): Set<string> {
  const out = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of entities) {
      if (e.type === 'location' && e.parentId && out.has(e.parentId) && !out.has(e.id)) {
        out.add(e.id);
        grew = true;
      }
    }
  }
  return out;
}

/** Chain of containing places, outermost first. */
export function locationAncestors(entities: Entity[], id: string): Entity[] {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const chain: Entity[] = [];
  const seen = new Set<string>();
  let cur = byId.get(id);
  while (cur && cur.type === 'location' && cur.parentId && !seen.has(cur.parentId)) {
    seen.add(cur.parentId);
    const parent = byId.get(cur.parentId);
    if (!parent) break;
    chain.unshift(parent);
    cur = parent;
  }
  return chain;
}

/* ------------------------------------------------------------------ */
/* Factories                                                           */
/* ------------------------------------------------------------------ */

export function createEntity<T extends EntityType>(
  type: T,
  id: string,
  init: Partial<Omit<EntityOf<T>, 'type' | 'id'>> = {},
  now = Date.now(),
): EntityOf<T> {
  return EntitySchema.parse({
    name: ENTITY_META[type].defaultName,
    createdAt: now,
    updatedAt: now,
    ...init,
    id,
    type,
  }) as EntityOf<T>;
}

export function createWorldDoc(id: string, name: string, now = Date.now()): WorldDoc {
  return WorldDocSchema.parse({ id, name, createdAt: now, updatedAt: now, nodes: [], edges: [] });
}
