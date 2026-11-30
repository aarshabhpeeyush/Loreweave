import { beforeEach, describe, expect, it } from 'vitest';
import { useCanvasStore, HISTORY_LIMIT } from '@/lib/store/canvasStore';
import { ENTITY_TYPES, createWorldDoc } from '@/lib/schemas/entities';

const s = () => useCanvasStore.getState();

beforeEach(() => {
  s().load(createWorldDoc('w1', 'Test'));
});

describe('canvas store', () => {
  it('creates every entity type', () => {
    for (const t of ENTITY_TYPES) s().addEntity(t, { x: 0, y: 0 }, 'canvas');
    expect(s().nodes.map((n) => n.data.type).sort()).toEqual([...ENTITY_TYPES].sort());
    expect(s().toDoc()!.nodes).toHaveLength(12);
  });

  it('connects nodes with a typed, labelled relation and edits it', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const b = s().addEntity('faction', { x: 300, y: 0 }, 'canvas');
    const r = s().connect({ source: a, target: b, sourceHandle: 'right', targetHandle: 'left' });
    expect(r.ok).toBe(true);
    const id = (r as { edgeId: string }).edgeId;
    expect(s().edges[0].data).toEqual({ relationType: 'related', label: '' });
    s().updateEdge(id, { relationType: 'memberOf' });
    s().updateEdge(id, { label: 'sworn to' });
    expect(s().edges[0].data).toEqual({ relationType: 'memberOf', label: 'sworn to' });
  });

  it('rejects self-loops, duplicates and parentOf cycles', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const b = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const c = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    expect(s().connect({ source: a, target: a, sourceHandle: null, targetHandle: null }).ok).toBe(false);
    expect(s().connect({ source: a, target: b, sourceHandle: null, targetHandle: null }).ok).toBe(true);
    expect(s().connect({ source: b, target: a, sourceHandle: null, targetHandle: null }).ok).toBe(false);
    expect(s().connect({ source: a, target: b, sourceHandle: null, targetHandle: null }, { relationType: 'parentOf' }).ok).toBe(true);
    expect(s().connect({ source: b, target: c, sourceHandle: null, targetHandle: null }, { relationType: 'parentOf' }).ok).toBe(true);
    expect(s().connect({ source: c, target: a, sourceHandle: null, targetHandle: null }, { relationType: 'parentOf' }).ok).toBe(false);
    // changing an existing edge's type into a cycle is also rejected
    const r = s().connect({ source: c, target: a, sourceHandle: null, targetHandle: null }, { relationType: 'ally' });
    expect(r.ok).toBe(true);
    expect(s().updateEdge((r as { edgeId: string }).edgeId, { relationType: 'parentOf' }).ok).toBe(false);
  });

  it('deletes entities after confirmation and removes orphaned edges', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const b = s().addEntity('location', { x: 0, y: 0 }, 'canvas');
    const c = s().addEntity('event', { x: 0, y: 0 }, 'canvas');
    s().connect({ source: a, target: b, sourceHandle: null, targetHandle: null });
    s().connect({ source: c, target: a, sourceHandle: null, targetHandle: null });
    s().connect({ source: b, target: c, sourceHandle: null, targetHandle: null });

    s().requestDelete([a]);
    expect(s().pendingDelete).toEqual([a]);
    expect(s().nodes).toHaveLength(3); // nothing removed until confirmed
    s().cancelDelete();
    expect(s().nodes).toHaveLength(3);

    s().requestDelete([a]);
    s().confirmDelete();
    expect(s().nodes.map((n) => n.id)).toEqual([b, c]);
    expect(s().edges).toHaveLength(1);
    expect(s().edges.every((e) => e.source !== a && e.target !== a)).toBe(true);
  });

  it('undoes and redoes create, delete, move, edge and field edits', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const b = s().addEntity('character', { x: 100, y: 0 }, 'canvas');
    s().updateEntity(a, { name: 'Isolde' });
    s().connect({ source: a, target: b, sourceHandle: null, targetHandle: null });
    // drag: start + end
    s().onNodesChange([{ type: 'position', id: a, position: { x: 50, y: 50 }, dragging: true }]);
    s().onNodesChange([{ type: 'position', id: a, position: { x: 80, y: 90 }, dragging: true }]);
    s().onNodesChange([{ type: 'position', id: a, dragging: false }]);
    s().deleteEntities([b]);

    expect(s().nodes).toHaveLength(1);
    s().undo(); // delete
    expect(s().nodes).toHaveLength(2);
    expect(s().edges).toHaveLength(1);
    s().undo(); // move
    expect(s().nodes.find((n) => n.id === a)!.position).toEqual({ x: 0, y: 0 });
    s().undo(); // connect
    expect(s().edges).toHaveLength(0);
    s().undo(); // field edit
    expect(s().nodes.find((n) => n.id === a)!.data.name).toBe('New Character');
    s().undo(); // create b
    s().undo(); // create a
    expect(s().nodes).toHaveLength(0);
    expect(s().canUndo()).toBe(false);

    for (let i = 0; i < 6; i++) s().redo();
    expect(s().nodes).toHaveLength(1);
    expect(s().nodes[0].data.name).toBe('Isolde');
    expect(s().nodes[0].position).toEqual({ x: 80, y: 90 });
  });

  it('keeps at least 50 undo steps', () => {
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(50);
    const ids: string[] = [];
    for (let i = 0; i < 60; i++) ids.push(s().addEntity('item', { x: i, y: 0 }, 'canvas'));
    for (let i = 0; i < 60; i++) s().undo();
    expect(s().nodes).toHaveLength(0);
    for (let i = 0; i < 60; i++) s().redo();
    expect(s().nodes).toHaveLength(60);
  });

  it('coalesces rapid typing in one field into a single undo step', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    for (const name of ['I', 'Is', 'Iso', 'Isol']) s().updateEntity(a, { name }, { coalesce: true });
    expect(s().nodes[0].data.name).toBe('Isol');
    s().undo();
    expect(s().nodes[0].data.name).toBe('New Character');
  });

  it('bumps the revision on content changes but not on selection', () => {
    const r0 = s().revision;
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    const r1 = s().revision;
    expect(r1).toBeGreaterThan(r0);
    s().select([a]);
    expect(s().revision).toBe(r1);
  });

  it('round-trips through toDoc/load', () => {
    const a = s().addEntity('character', { x: 10, y: 20 }, 'canvas');
    const b = s().addEntity('familyTree', { x: 0, y: 0 }, 'canvas');
    s().connect({ source: a, target: b, sourceHandle: 'top', targetHandle: 'left' });
    const doc = s().toDoc()!;
    s().load(doc);
    expect(s().toDoc()).toEqual(doc);
  });
});

describe('family tree actions', () => {
  it('adds members and rejects impossible links', () => {
    const t = s().addEntity('familyTree', { x: 0, y: 0 }, 'canvas');
    const p = s().familyAddMember(t, { name: 'Parent' })!;
    const c = s().familyAddMember(t, { name: 'Child' })!;
    expect(s().familyAddLink(t, { kind: 'parent', from: p, to: c }).ok).toBe(true);
    expect(s().familyAddLink(t, { kind: 'parent', from: c, to: p })).toEqual({ ok: false, reason: 'cycle' });
    expect(s().familyAddLink(t, { kind: 'parent', from: p, to: p })).toEqual({ ok: false, reason: 'self-parenting' });
    const node = s().nodes.find((n) => n.id === t)!;
    expect(node.data.type === 'familyTree' && node.data.links).toHaveLength(1);
  });
});
