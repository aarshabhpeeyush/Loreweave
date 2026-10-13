import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  _resetDbForTests,
  createAutosaver,
  createWorld,
  db,
  deleteWorld,
  importWorld,
  listWorlds,
  loadWorld,
  saveWorld,
} from '@/lib/persistence/localStore';
import { checkIntegrity } from '@/lib/persistence/integrity';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { buildSampleWorld } from '@/lib/sampleWorld';
import { log } from '@/lib/logger';

beforeEach(async () => {
  await _resetDbForTests();
  log.clear();
});
afterEach(async () => {
  await _resetDbForTests();
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('local persistence', () => {
  it('saves and fully restores a world', async () => {
    const world = buildSampleWorld();
    await saveWorld(world, 'manual');
    const report = await loadWorld(world.id);
    expect(report.result).toBe('ok');
    expect(report.doc).toEqual(world);
    expect((await listWorlds())[0]).toMatchObject({ id: world.id, nodeCount: world.nodes.length });
  });

  it('autosaves within 2 seconds of the last edit and restores with zero loss', async () => {
    const w = await createWorld('Autosave test');
    const store = useCanvasStore.getState();
    store.load(w);
    const saver = createAutosaver(() => useCanvasStore.getState().toDoc());
    const unsub = useCanvasStore.subscribe(() => saver.schedule());

    const a = store.addEntity('character', { x: 1, y: 2 }, 'canvas');
    useCanvasStore.getState().updateEntity(a, { name: 'Isolde', tags: ['queen'] });
    const editedAt = Date.now();
    const expected = useCanvasStore.getState().toDoc();

    // poll the database until the edit lands
    let saved = (await db().worlds.get(w.id))!;
    while (saved.nodes.length === 0 && Date.now() - editedAt < 3000) {
      await sleep(50);
      saved = (await db().worlds.get(w.id))!;
    }
    expect(Date.now() - editedAt).toBeLessThan(2000);
    unsub();
    saver.dispose();

    const restored = await loadWorld(w.id);
    expect(restored.doc).toEqual(expected);
    expect(log.getRecords().some((r) => r.event === 'canvas.save' && r.data.trigger === 'autosave')).toBe(true);
  });

  it('keeps saving during continuous edits (max wait)', async () => {
    const w = await createWorld('Max wait');
    useCanvasStore.getState().load(w);
    const saver = createAutosaver(() => useCanvasStore.getState().toDoc(), { delay: 700, maxWait: 1800 });
    const start = Date.now();
    // edit every 200ms for 2.4s — debounce alone would never fire
    while (Date.now() - start < 2400) {
      useCanvasStore.getState().addEntity('item', { x: 0, y: 0 }, 'canvas');
      saver.schedule();
      await sleep(200);
    }
    const saved = (await db().worlds.get(w.id))!;
    expect(saved.nodes.length).toBeGreaterThan(0);
    await saver.flush();
    expect((await db().worlds.get(w.id))!.nodes.length).toBe(useCanvasStore.getState().nodes.length);
    saver.dispose();
  });

  it('repairs orphaned edges on load and logs the integrity result', async () => {
    const world = buildSampleWorld();
    world.edges.push({ id: 'bad', source: 'ghost', target: world.nodes[0].id, sourceHandle: null, targetHandle: null, type: 'relation', data: { relationType: 'ally', label: '' } });
    await saveWorld(world, 'manual');
    const r = await loadWorld(world.id);
    expect(r.result).toBe('repaired');
    expect(r.doc!.edges.some((e) => e.id === 'bad')).toBe(false);
    expect(log.getRecords().find((x) => x.event === 'canvas.load')?.data.integrity).toBe('repaired');
  });

  it('fails integrity for garbage', () => {
    expect(checkIntegrity({ nope: true }).result).toBe('failed');
  });

  it('imports under a new id when the world already exists, keeping assets', async () => {
    const world = buildSampleWorld();
    await saveWorld(world, 'manual');
    const asset = { id: 'a1', worldId: world.id, name: 'x.png', mime: 'image/png', dataUrl: 'data:image/png;base64,AA==', createdAt: 1 };
    const copy = await importWorld(world, [asset]);
    expect(copy.id).not.toBe(world.id);
    expect(copy.nodes).toEqual(world.nodes);
    expect(await db().assets.get([copy.id, 'a1'])).toMatchObject({ worldId: copy.id });
    await deleteWorld(copy.id);
    expect(await db().assets.where('worldId').equals(copy.id).count()).toBe(0);
  });
});
