/**
 * Zod schemas for every entity, relation and world document.
 * This file is the single source of truth: types, defaults, inspector fields,
 * persistence validation and import/export all derive from it.
 */
import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Entity types                                                        */
/* ------------------------------------------------------------------ */

export const ENTITY_TYPES = [
  'world',
  'location',
  'character',
  'magicSystem',
  'event',
  'familyTree',
  'faction',
  'item',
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
  magicSystem: { label: 'Magic System', plural: 'Magic Systems', color: '#b07cf0', card: true, defaultName: 'New Magic System' },
  event: { label: 'Event', plural: 'Events', color: '#f0845b', card: true, defaultName: 'New Event' },
  familyTree: { label: 'Family Tree', plural: 'Family Trees', color: '#e0c050', card: false, defaultName: 'New Family Tree' },
  faction: { label: 'Faction', plural: 'Factions', color: '#e05b7a', card: false, defaultName: 'New Faction' },
  item: { label: 'Item', plural: 'Items', color: '#50c4d0', card: false, defaultName: 'New Item' },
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

/* ------------------------------------------------------------------ */
/* Family tree                                                         */
/* ------------------------------------------------------------------ */

export const FamilyMemberSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  born: z.string().default(''),
  died: z.string().default(''),
  /** Optional link to a Character entity on the main canvas. */
  characterId: z.string().nullable().default(null),
});
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;

export const FAMILY_LINK_KINDS = ['parent', 'spouse'] as const;
export const FamilyLinkSchema = z.object({
  id: z.string().min(1),
  /** parent: `from` is the parent of `to`. spouse: undirected. */
  kind: z.enum(FAMILY_LINK_KINDS),
  from: z.string().min(1),
  to: z.string().min(1),
});
export type FamilyLink = z.infer<typeof FamilyLinkSchema>;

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
  region: z.string().default(''),
  climate: z.string().default(''),
  governingFaction: z.string().default(''),
});

export const CharacterEntitySchema = z.object({
  ...baseFields,
  type: z.literal('character'),
  role: z.string().default(''),
  status: z.enum(CHARACTER_STATUSES).default('alive'),
  species: z.string().default(''),
  affiliations: z.array(z.string()).default([]),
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

export const CustomEntitySchema = z.object({
  ...baseFields,
  type: z.literal('custom'),
  kindLabel: z.string().default(''),
});

export const EntitySchema = z.discriminatedUnion('type', [
  WorldEntitySchema,
  LocationEntitySchema,
  CharacterEntitySchema,
  MagicSystemEntitySchema,
  EventEntitySchema,
  FamilyTreeEntitySchema,
  FactionEntitySchema,
  ItemEntitySchema,
  CustomEntitySchema,
]);

export type Entity = z.infer<typeof EntitySchema>;
export type EntityOf<T extends EntityType> = Extract<Entity, { type: T }>;
export type CharacterEntity = EntityOf<'character'>;
export type MagicSystemEntity = EntityOf<'magicSystem'>;
export type EventEntity = EntityOf<'event'>;
export type LocationEntity = EntityOf<'location'>;
export type WorldEntity = EntityOf<'world'>;
export type FamilyTreeEntity = EntityOf<'familyTree'>;

/* ------------------------------------------------------------------ */
/* Inspector field definitions (derived UI metadata)                   */
/* ------------------------------------------------------------------ */

export type FieldKind = 'text' | 'textarea' | 'select' | 'list';
export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  options?: readonly string[];
  placeholder?: string;
}

export const FIELD_DEFS: Record<EntityType, FieldDef[]> = {
  world: [
    { key: 'genre', label: 'Genre', kind: 'text', placeholder: 'High fantasy, space opera…' },
    { key: 'era', label: 'Era', kind: 'text' },
    { key: 'summary', label: 'Summary', kind: 'textarea' },
  ],
  location: [
    { key: 'region', label: 'Region', kind: 'text' },
    { key: 'climate', label: 'Climate', kind: 'text' },
    { key: 'governingFaction', label: 'Governing faction', kind: 'text' },
  ],
  character: [
    { key: 'role', label: 'Role', kind: 'text', placeholder: 'Exiled queen, smuggler…' },
    { key: 'status', label: 'Status', kind: 'select', options: CHARACTER_STATUSES },
    { key: 'species', label: 'Species', kind: 'text' },
    { key: 'affiliations', label: 'Affiliations', kind: 'list', placeholder: 'Comma separated' },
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
  custom: [{ key: 'kindLabel', label: 'Kind', kind: 'text', placeholder: 'Language, deity, ship…' }],
};

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const RELATION_TYPES = [
  'related',
  'ally',
  'rival',
  'enemy',
  'parentOf',
  'spouseOf',
  'siblingOf',
  'memberOf',
  'leads',
  'locatedIn',
  'owns',
  'created',
  'participatedIn',
  'practices',
  'custom',
] as const;
export const RelationTypeSchema = z.enum(RELATION_TYPES);
export type RelationType = z.infer<typeof RelationTypeSchema>;

export const RELATION_META: Record<RelationType, { label: string; color: string }> = {
  related: { label: 'related to', color: '#7a8499' },
  ally: { label: 'ally of', color: '#4fb286' },
  rival: { label: 'rival of', color: '#e0a050' },
  enemy: { label: 'enemy of', color: '#e05b5b' },
  parentOf: { label: 'parent of', color: '#e0c050' },
  spouseOf: { label: 'spouse of', color: '#e07cc0' },
  siblingOf: { label: 'sibling of', color: '#c0a0e0' },
  memberOf: { label: 'member of', color: '#5b9cf0' },
  leads: { label: 'leads', color: '#e05b7a' },
  locatedIn: { label: 'located in', color: '#50c4d0' },
  owns: { label: 'owns', color: '#50d090' },
  created: { label: 'created', color: '#b07cf0' },
  participatedIn: { label: 'participated in', color: '#f0845b' },
  practices: { label: 'practices', color: '#b07cf0' },
  custom: { label: 'custom', color: '#9aa3b5' },
};

export const RelationDataSchema = z.object({
  relationType: RelationTypeSchema.default('related'),
  /** Free-text label; shown instead of the type label when set. */
  label: z.string().default(''),
});
export type RelationData = z.infer<typeof RelationDataSchema>;

export function relationDisplayLabel(data: RelationData): string {
  return data.label.trim() || RELATION_META[data.relationType].label;
}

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
