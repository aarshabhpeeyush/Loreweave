import { beforeEach, describe, expect, it } from 'vitest';
import { log } from '@/lib/logger';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { createWorldDoc } from '@/lib/schemas/entities';
import { toMarkdown } from '@/lib/export/exporter';

const s = () => useCanvasStore.getState();
const events = () => log.getRecords().map((r) => r.event);

beforeEach(() => {
  log.clear();
  s().load(createWorldDoc('w', 'Log test'));
});

describe('logging hooks', () => {
  it('logs entity create / update / delete with the required fields', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'sidebar');
    const b = s().addEntity('location', { x: 0, y: 0 }, 'canvas');
    s().connect({ source: a, target: b, sourceHandle: null, targetHandle: null });
    s().updateEntity(a, { name: 'X', role: 'Y' });
    s().deleteEntities([a]);
    const recs = log.getRecords();
    expect(recs.find((r) => r.event === 'entity.create')!.data).toMatchObject({ type: 'character', id: a, worldId: 'w', source: 'sidebar' });
    const upd = recs.find((r) => r.event === 'entity.update')!.data;
    expect(upd).toMatchObject({ id: a, fields: ['name', 'role'] });
    expect(typeof upd.timestamp).toBe('number');
    expect(recs.find((r) => r.event === 'entity.delete')!.data).toMatchObject({ id: a, cascadeCount: 1 });
    expect(recs.find((r) => r.event === 'edge.connect')!.data).toMatchObject({ source: a, target: b, relationType: 'related' });
  });

  it('warns on rejected connections', () => {
    const a = s().addEntity('character', { x: 0, y: 0 }, 'canvas');
    s().connect({ source: a, target: a, sourceHandle: null, targetHandle: null });
    const rec = log.getRecords().find((r) => r.event === 'edge.connect')!;
    expect(rec.level).toBe('warn');
    expect(rec.data.rejected).toBe(true);
  });

  it('logs exports and error boundaries with the preceding user action', () => {
    toMarkdown(s().toDoc()!);
    expect(events()).toContain('export');
    log.action('clicked thing');
    log.error.boundary({ message: 'boom', componentStack: 'at X' });
    expect(log.getRecords().at(-1)!.data).toMatchObject({ message: 'boom', lastAction: 'clicked thing' });
  });
});
