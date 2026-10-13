/**
 * Zustand canvas store: nodes, edges, selection and undo/redo history.
 *
 * Every content mutation increments `revision`, which the autosaver watches.
 * History entries are whole-graph snapshots (cheap: arrays are immutable and
 * structurally shared). Rapid edits to the same field are coalesced.
 */
import { create } from 'zustand';
import { applyEdgeChanges, applyNodeChanges, type Connection, type Edge, type EdgeChange, type Node, type NodeChange } from '@xyflow/react';
import { nanoid } from 'nanoid';
import {
  createEntity,
  type Entity,
  type EntityType,
  type FamilyLink,
  type FamilyMember,
  type RelationData,
  type Viewport,
  type WorldDoc,
} from '@/lib/schemas/entities';
import { log, type CreateSource } from '@/lib/logger';
import {
  addMember as ftAddMember,
  removeLink as ftRemoveLink,
  removeMember as ftRemoveMember,
  updateMember as ftUpdateMember,
  validateFamilyLink,
  type FamilyLinkError,
  type FamilyTreeData,
} from '@/lib/familyTree';

export type AppNode = Node<Entity, EntityType>;
export type AppEdge = Edge<RelationData, 'relation'>;

export const HISTORY_LIMIT = 100;
const COALESCE_MS = 1000;

interface Snapshot {
  nodes: AppNode[];
  edges: AppEdge[];
}
interface HistoryEntry extends Snapshot {
  label: string;
}

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export type ConnectResult = { ok: true; edgeId: string } | { ok: false; reason: string };

export interface CanvasState {
  worldId: string | null;
  worldName: string;
  worldDescription: string;
  createdAt: number;
  updatedAt: number;
  viewport: Viewport | null;

  nodes: AppNode[];
  edges: AppEdge[];
  past: HistoryEntry[];
  future: HistoryEntry[];
  revision: number;

  saveStatus: SaveStatus;
  pendingDelete: string[] | null;
  familyBoardId: string | null;
  snapToGrid: boolean;

  /* lifecycle */
  load(doc: WorldDoc): void;
  reset(): void;
  toDoc(): WorldDoc | null;

  /* react-flow plumbing */
  onNodesChange(changes: NodeChange<AppNode>[]): void;
  onEdgesChange(changes: EdgeChange<AppEdge>[]): void;
  setViewport(v: Viewport): void;

  /* entities */
  addEntity(type: EntityType, position: { x: number; y: number }, source: CreateSource, init?: Partial<Entity>): string;
  updateEntity(id: string, patch: Partial<Entity>, opts?: { coalesce?: boolean }): void;
  setExpanded(id: string, expanded: boolean): void;
  moveNode(id: string, position: { x: number; y: number }): void;
  requestDelete(ids: string[]): void;
  cancelDelete(): void;
  confirmDelete(): void;
  deleteEntities(ids: string[]): number;
  select(ids: string[]): void;

  /* edges */
  connect(conn: Connection, relation?: Partial<RelationData>): ConnectResult;
  updateEdge(id: string, patch: Partial<RelationData>): ConnectResult;
  deleteEdges(ids: string[]): void;

  /* family trees */
  openFamilyBoard(id: string | null): void;
  familyAddMember(treeId: string, member: Partial<FamilyMember>): string | null;
  familyUpdateMember(treeId: string, memberId: string, patch: Partial<FamilyMember>): void;
  familyRemoveMember(treeId: string, memberId: string): void;
  familyAddLink(treeId: string, link: Omit<FamilyLink, 'id'>): { ok: true } | { ok: false; reason: FamilyLinkError };
  familyRemoveLink(treeId: string, linkId: string): void;

  /* world meta */
  renameWorld(name: string): void;
  setSaveStatus(s: SaveStatus): void;
  toggleSnap(): void;

  /* history */
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
}

let lastCoalesce: { key: string; at: number } | null = null;
let dragInProgress = false;

const initial = {
  worldId: null,
  worldName: '',
  worldDescription: '',
  createdAt: 0,
  updatedAt: 0,
  viewport: null,
  nodes: [] as AppNode[],
  edges: [] as AppEdge[],
  past: [] as HistoryEntry[],
  future: [] as HistoryEntry[],
  revision: 0,
  saveStatus: 'idle' as SaveStatus,
  pendingDelete: null,
  familyBoardId: null,
  snapToGrid: true,
};

/** Detects whether adding parentOf(source -> target) would create an ancestry cycle. */
export function wouldCreateParentCycle(edges: AppEdge[], source: string, target: string, ignoreEdgeId?: string) {
  const children = new Map<string, string[]>();
  for (const e of edges) {
    if (e.id === ignoreEdgeId || e.data?.relationType !== 'parentOf') continue;
    children.set(e.source, [...(children.get(e.source) ?? []), e.target]);
  }
  // cycle iff source is reachable from target
  const stack = [target];
  const seen = new Set<string>();
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === source) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    stack.push(...(children.get(cur) ?? []));
  }
  return false;
}

export const useCanvasStore = create<CanvasState>()((set, get) => {
  /** Push the current graph onto the undo stack. */
  function checkpoint(label: string, coalesceKey?: string): Partial<CanvasState> {
    const now = Date.now();
    if (coalesceKey && lastCoalesce && lastCoalesce.key === coalesceKey && now - lastCoalesce.at < COALESCE_MS) {
      lastCoalesce.at = now;
      return { future: [] };
    }
    lastCoalesce = coalesceKey ? { key: coalesceKey, at: now } : null;
    const { nodes, edges, past } = get();
    const next = [...past, { nodes, edges, label }];
    if (next.length > HISTORY_LIMIT) next.splice(0, next.length - HISTORY_LIMIT);
    return { past: next, future: [] };
  }

  function bump(): Partial<CanvasState> {
    return { revision: get().revision + 1, updatedAt: Date.now() };
  }

  function mutateFamily(treeId: string, label: string, fn: (t: FamilyTreeData) => FamilyTreeData) {
    const node = get().nodes.find((n) => n.id === treeId);
    if (!node || node.data.type !== 'familyTree') return;
    const next = fn({ members: node.data.members, links: node.data.links });
    get().updateEntity(treeId, { members: next.members, links: next.links } as Partial<Entity>);
    void label;
  }

  return {
    ...initial,

    load(doc) {
      lastCoalesce = null;
      dragInProgress = false;
      set({
        ...initial,
        snapToGrid: get().snapToGrid,
        worldId: doc.id,
        worldName: doc.name,
        worldDescription: doc.description,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        viewport: doc.viewport,
        nodes: doc.nodes.map((n) => ({ id: n.id, type: n.type, position: n.position, data: n.data })),
        edges: doc.edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
          type: 'relation' as const,
          data: e.data,
        })),
      });
    },

    reset() {
      set({ ...initial });
    },

    toDoc() {
      const s = get();
      if (!s.worldId) return null;
      return {
        id: s.worldId,
        name: s.worldName,
        description: s.worldDescription,
        schemaVersion: 1,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        viewport: s.viewport,
        nodes: s.nodes.map((n) => ({
          id: n.id,
          type: n.data.type,
          position: { x: n.position.x, y: n.position.y },
          data: n.data,
        })),
        edges: s.edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle ?? null,
          targetHandle: e.targetHandle ?? null,
          type: 'relation' as const,
          data: e.data ?? { relationType: 'related', label: '' },
        })),
      };
    },

    onNodesChange(changes) {
      // Deletions go through requestDelete() so they can be confirmed.
      const safe = changes.filter((c) => c.type !== 'remove');
      if (!safe.length) return;
      let patch: Partial<CanvasState> = {};
      let contentChanged = false;
      for (const c of safe) {
        if (c.type !== 'position') continue;
        if (c.dragging) {
          if (!dragInProgress) {
            dragInProgress = true;
            patch = { ...patch, ...checkpoint('move') };
          }
        } else if (dragInProgress) {
          dragInProgress = false;
          contentChanged = true;
        } else if (c.position) {
          // keyboard nudges
          patch = { ...patch, ...checkpoint('nudge', 'nudge') };
          contentChanged = true;
        }
      }
      set({ ...patch, nodes: applyNodeChanges(safe, get().nodes), ...(contentChanged ? bump() : {}) });
    },

    onEdgesChange(changes) {
      const safe = changes.filter((c) => c.type !== 'remove');
      if (!safe.length) return;
      set({ edges: applyEdgeChanges(safe, get().edges) });
    },

    setViewport(v) {
      set({ viewport: v, revision: get().revision + 1 });
    },

    addEntity(type, position, source, init = {}) {
      const id = nanoid(12);
      const entity = createEntity(type, id, init as never);
      const node: AppNode = { id, type, position, data: entity, selected: true };
      set({
        ...checkpoint(`create ${type}`),
        nodes: [...get().nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), node],
        edges: get().edges.map((e) => (e.selected ? { ...e, selected: false } : e)),
        ...bump(),
      });
      log.entity.create({ type, id, worldId: get().worldId, source });
      log.action(`create ${type}`);
      return id;
    },

    updateEntity(id, patch, opts = {}) {
      const node = get().nodes.find((n) => n.id === id);
      if (!node) return;
      const fields = Object.keys(patch).filter((k) => k !== 'id' && k !== 'type');
      if (!fields.length) return;
      const changed = fields.filter(
        (k) => JSON.stringify((node.data as Record<string, unknown>)[k]) !== JSON.stringify((patch as Record<string, unknown>)[k]),
      );
      if (!changed.length) return;
      const key = opts.coalesce ? `edit:${id}:${[...changed].sort().join(',')}` : undefined;
      const data = { ...node.data, ...patch, id: node.data.id, type: node.data.type, updatedAt: Date.now() } as Entity;
      set({
        ...checkpoint(`edit ${changed.join(',')}`, key),
        nodes: get().nodes.map((n) => (n.id === id ? { ...n, data } : n)),
        ...bump(),
      });
      log.entity.update({ id, fields: changed });
    },

    setExpanded(id, expanded) {
      // View state: persisted, but intentionally not an undo step.
      set({
        nodes: get().nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, expanded } } : n)),
        ...bump(),
      });
    },

    moveNode(id, position) {
      if (!get().nodes.some((n) => n.id === id)) return;
      set({
        ...checkpoint('move'),
        nodes: get().nodes.map((n) => (n.id === id ? { ...n, position, selected: true } : { ...n, selected: false })),
        ...bump(),
      });
    },

    requestDelete(ids) {
      const existing = ids.filter((id) => get().nodes.some((n) => n.id === id));
      if (existing.length) set({ pendingDelete: existing });
    },
    cancelDelete() {
      set({ pendingDelete: null });
    },
    confirmDelete() {
      const ids = get().pendingDelete;
      set({ pendingDelete: null });
      if (ids) get().deleteEntities(ids);
    },

    deleteEntities(ids) {
      const idSet = new Set(ids);
      const { nodes, edges } = get();
      const doomed = nodes.filter((n) => idSet.has(n.id));
      if (!doomed.length) return 0;
      const orphaned = edges.filter((e) => idSet.has(e.source) || idSet.has(e.target));
      set({
        ...checkpoint(`delete ${doomed.length}`),
        nodes: nodes.filter((n) => !idSet.has(n.id)),
        edges: edges.filter((e) => !idSet.has(e.source) && !idSet.has(e.target)),
        familyBoardId: idSet.has(get().familyBoardId ?? '') ? null : get().familyBoardId,
        ...bump(),
      });
      for (const n of doomed) {
        const cascadeCount = orphaned.filter((e) => e.source === n.id || e.target === n.id).length;
        log.entity.delete({ id: n.id, type: n.data.type, cascadeCount });
      }
      log.action(`delete ${doomed.length} entities`);
      return orphaned.length;
    },

    select(ids) {
      const s = new Set(ids);
      set({
        nodes: get().nodes.map((n) => ({ ...n, selected: s.has(n.id) })),
        edges: get().edges.map((e) => (e.selected ? { ...e, selected: false } : e)),
      });
    },

    connect(conn, relation = {}) {
      const relationType = relation.relationType ?? 'related';
      const reject = (reason: string): ConnectResult => {
        log.edge.rejected({ source: conn.source ?? '', target: conn.target ?? '', relationType, reason });
        return { ok: false, reason };
      };
      const { nodes, edges } = get();
      if (!conn.source || !conn.target) return reject('missing endpoint');
      if (conn.source === conn.target) return reject('an entity cannot relate to itself');
      if (!nodes.some((n) => n.id === conn.source) || !nodes.some((n) => n.id === conn.target)) {
        return reject('unknown entity');
      }
      const dup = edges.some(
        (e) =>
          e.data?.relationType === relationType &&
          ((e.source === conn.source && e.target === conn.target) ||
            (e.source === conn.target && e.target === conn.source)),
      );
      if (dup) return reject('that relationship already exists');
      if (relationType === 'parentOf' && wouldCreateParentCycle(edges, conn.source, conn.target)) {
        return reject('that would make someone their own ancestor');
      }
      const id = `e_${nanoid(10)}`;
      const edge: AppEdge = {
        id,
        source: conn.source,
        target: conn.target,
        sourceHandle: conn.sourceHandle ?? null,
        targetHandle: conn.targetHandle ?? null,
        type: 'relation',
        data: { relationType, label: relation.label ?? '' },
      };
      set({ ...checkpoint('connect'), edges: [...edges, edge], ...bump() });
      log.edge.connect({ source: conn.source, target: conn.target, relationType, id });
      log.action('connect');
      return { ok: true, edgeId: id };
    },

    updateEdge(id, patch) {
      const edge = get().edges.find((e) => e.id === id);
      if (!edge || !edge.data) return { ok: false, reason: 'unknown edge' };
      const next = { ...edge.data, ...patch };
      if (
        patch.relationType === 'parentOf' &&
        edge.data.relationType !== 'parentOf' &&
        wouldCreateParentCycle(get().edges, edge.source, edge.target, id)
      ) {
        const reason = 'that would make someone their own ancestor';
        log.edge.rejected({ source: edge.source, target: edge.target, relationType: 'parentOf', reason });
        return { ok: false, reason };
      }
      const key = patch.label !== undefined ? `edge:${id}:label` : undefined;
      set({
        ...checkpoint('edit relation', key),
        edges: get().edges.map((e) => (e.id === id ? { ...e, data: next } : e)),
        ...bump(),
      });
      if (patch.relationType) {
        log.edge.connect({ source: edge.source, target: edge.target, relationType: patch.relationType, id });
      }
      return { ok: true, edgeId: id };
    },

    deleteEdges(ids) {
      const s = new Set(ids);
      if (!get().edges.some((e) => s.has(e.id))) return;
      set({ ...checkpoint('delete edge'), edges: get().edges.filter((e) => !s.has(e.id)), ...bump() });
    },

    openFamilyBoard(id) {
      set({ familyBoardId: id });
    },

    familyAddMember(treeId, member) {
      const id = `m_${nanoid(8)}`;
      const full: FamilyMember = { id, name: 'New person', born: '', died: '', characterId: null, ...member };
      full.id = id;
      const exists = get().nodes.some((n) => n.id === treeId && n.data.type === 'familyTree');
      if (!exists) return null;
      mutateFamily(treeId, 'add member', (t) => ftAddMember(t, full));
      return id;
    },
    familyUpdateMember(treeId, memberId, patch) {
      const node = get().nodes.find((n) => n.id === treeId);
      if (!node || node.data.type !== 'familyTree') return;
      const next = ftUpdateMember({ members: node.data.members, links: node.data.links }, memberId, patch);
      get().updateEntity(treeId, { members: next.members } as Partial<Entity>, {
        coalesce: true,
      });
    },
    familyRemoveMember(treeId, memberId) {
      mutateFamily(treeId, 'remove member', (t) => ftRemoveMember(t, memberId));
    },
    familyAddLink(treeId, link) {
      const node = get().nodes.find((n) => n.id === treeId);
      if (!node || node.data.type !== 'familyTree') return { ok: false, reason: 'unknown-member' };
      const tree = { members: node.data.members, links: node.data.links };
      const r = validateFamilyLink(tree, link);
      if (!r.ok) {
        log.edge.rejected({ source: link.from, target: link.to, relationType: `family.${link.kind}`, reason: r.reason });
        return r;
      }
      const full: FamilyLink = { ...link, id: `l_${nanoid(8)}` };
      mutateFamily(treeId, 'add link', (t) => ({ ...t, links: [...t.links, full] }));
      log.edge.connect({ source: link.from, target: link.to, relationType: `family.${link.kind}`, id: full.id });
      return { ok: true };
    },
    familyRemoveLink(treeId, linkId) {
      mutateFamily(treeId, 'remove link', (t) => ftRemoveLink(t, linkId));
    },

    renameWorld(name) {
      if (name === get().worldName) return;
      set({ worldName: name, ...bump() });
    },
    setSaveStatus(saveStatus) {
      if (get().saveStatus !== saveStatus) set({ saveStatus });
    },
    toggleSnap() {
      set({ snapToGrid: !get().snapToGrid });
    },

    undo() {
      const { past, future, nodes, edges } = get();
      const prev = past[past.length - 1];
      if (!prev) return;
      lastCoalesce = null;
      set({
        past: past.slice(0, -1),
        future: [...future, { nodes, edges, label: prev.label }],
        nodes: prev.nodes,
        edges: prev.edges,
        ...bump(),
      });
      log.action(`undo ${prev.label}`);
    },
    redo() {
      const { past, future, nodes, edges } = get();
      const next = future[future.length - 1];
      if (!next) return;
      lastCoalesce = null;
      set({
        future: future.slice(0, -1),
        past: [...past, { nodes, edges, label: next.label }],
        nodes: next.nodes,
        edges: next.edges,
        ...bump(),
      });
      log.action(`redo ${next.label}`);
    },
    canUndo: () => get().past.length > 0,
    canRedo: () => get().future.length > 0,
  };
});
