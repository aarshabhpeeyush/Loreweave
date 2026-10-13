/**
 * Local-first persistence on IndexedDB (via Dexie) with a debounced autosaver.
 *
 * All writes go through a single promise chain so reads issued after a save
 * (e.g. navigating from the canvas to the wiki view) always see the latest data.
 */
import Dexie, { type Table } from 'dexie';
import { nanoid } from 'nanoid';
import {
  AssetSchema,
  createWorldDoc,
  type AssetRecord,
  type WorldDoc,
} from '@/lib/schemas/entities';
import { log, type SaveTrigger } from '@/lib/logger';
import { checkIntegrity, type IntegrityReport } from './integrity';

export { checkIntegrity, type IntegrityReport };

export interface WorldSummary {
  id: string;
  name: string;
  description: string;
  updatedAt: number;
  createdAt: number;
  nodeCount: number;
}

class LoreDB extends Dexie {
  worlds!: Table<WorldDoc, string>;
  assets!: Table<AssetRecord, [string, string]>;

  constructor() {
    super('loreweave');
    this.version(1).stores({
      worlds: 'id, updatedAt, name',
      assets: '[worldId+id], worldId',
    });
  }
}

let _db: LoreDB | null = null;
export function db(): LoreDB {
  if (!_db) _db = new LoreDB();
  return _db;
}

/** Test helper: drop the cached connection. */
export async function _resetDbForTests() {
  if (_db) {
    _db.close();
    await Dexie.delete('loreweave');
  }
  _db = null;
  writeChain = Promise.resolve();
}

let writeChain: Promise<unknown> = Promise.resolve();
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const p = writeChain.then(fn, fn);
  writeChain = p.catch(() => undefined);
  return p;
}
/** Resolves once every queued write has finished. */
export function whenIdle(): Promise<void> {
  return writeChain.then(() => undefined);
}

/* ------------------------------------------------------------------ */
/* Worlds                                                              */
/* ------------------------------------------------------------------ */

export async function listWorlds(): Promise<WorldSummary[]> {
  await whenIdle();
  const all = await db().worlds.orderBy('updatedAt').reverse().toArray();
  return all.map((w) => ({
    id: w.id,
    name: w.name,
    description: w.description,
    updatedAt: w.updatedAt,
    createdAt: w.createdAt,
    nodeCount: w.nodes.length,
  }));
}

export async function createWorld(name: string): Promise<WorldDoc> {
  const doc = createWorldDoc(nanoid(12), name.trim() || 'Untitled World');
  await saveWorld(doc, 'manual');
  return doc;
}

export function saveWorld(doc: WorldDoc, trigger: SaveTrigger): Promise<void> {
  return enqueue(async () => {
    const t0 = performance.now();
    const bytes = JSON.stringify(doc).length;
    await db().worlds.put(doc);
    log.canvas.save({
      worldId: doc.id,
      trigger,
      nodeCount: doc.nodes.length,
      edgeCount: doc.edges.length,
      bytes,
      durationMs: Math.round(performance.now() - t0),
    });
  });
}

export async function deleteWorld(id: string): Promise<void> {
  await enqueue(() =>
    db().transaction('rw', db().worlds, db().assets, async () => {
      await db().worlds.delete(id);
      await db().assets.where('worldId').equals(id).delete();
    }),
  );
}

export async function loadWorld(id: string): Promise<IntegrityReport> {
  await whenIdle();
  const t0 = performance.now();
  const raw = await db().worlds.get(id);
  if (!raw) {
    log.canvas.load({ worldId: id, durationMs: Math.round(performance.now() - t0), integrity: 'failed', issues: ['not found'] });
    return { doc: null, result: 'failed', issues: ['not found'] };
  }
  const report = checkIntegrity(raw);
  log.canvas.load({
    worldId: id,
    durationMs: Math.round(performance.now() - t0),
    integrity: report.result,
    issues: report.issues,
  });
  return report;
}

/* ------------------------------------------------------------------ */
/* Assets (images stored locally as data URLs)                         */
/* ------------------------------------------------------------------ */

const MAX_IMAGE_EDGE = 1200;

async function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Downscale large images so the local database stays small. */
async function shrinkImage(dataUrl: string, mime: string): Promise<string> {
  if (typeof document === 'undefined' || mime === 'image/svg+xml' || mime === 'image/gif') return dataUrl;
  const img = new Image();
  img.src = dataUrl;
  await img.decode().catch(() => undefined);
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  if (scale >= 1) return dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(mime === 'image/png' ? 'image/png' : 'image/jpeg', 0.88);
}

const assetCache = new Map<string, string>();
const cacheKey = (worldId: string, id: string) => `${worldId}/${id}`;

export async function putImage(worldId: string, file: File): Promise<string> {
  const id = `a_${nanoid(10)}`;
  const dataUrl = await shrinkImage(await fileToDataUrl(file), file.type);
  const record = AssetSchema.parse({ id, worldId, name: file.name, mime: file.type || 'image/png', dataUrl, createdAt: Date.now() });
  await enqueue(() => db().assets.put(record));
  assetCache.set(cacheKey(worldId, id), dataUrl);
  return id;
}

export async function getAssetUrl(worldId: string, id: string): Promise<string | null> {
  const k = cacheKey(worldId, id);
  const hit = assetCache.get(k);
  if (hit) return hit;
  const rec = await db().assets.get([worldId, id]);
  if (rec) assetCache.set(k, rec.dataUrl);
  return rec?.dataUrl ?? null;
}

export async function listAssets(worldId: string): Promise<AssetRecord[]> {
  await whenIdle();
  return db().assets.where('worldId').equals(worldId).toArray();
}

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

/** Store an imported world. If the id is already taken a fresh one is used. */
export async function importWorld(world: WorldDoc, assets: AssetRecord[]): Promise<WorldDoc> {
  const taken = await db().worlds.get(world.id);
  const doc: WorldDoc = taken ? { ...world, id: nanoid(12), name: `${world.name} (imported)` } : world;
  await enqueue(() =>
    db().transaction('rw', db().worlds, db().assets, async () => {
      await db().worlds.put(doc);
      await db().assets.bulkPut(assets.map((a) => ({ ...a, worldId: doc.id })));
    }),
  );
  log.canvas.save({
    worldId: doc.id,
    trigger: 'import',
    nodeCount: doc.nodes.length,
    edgeCount: doc.edges.length,
    bytes: JSON.stringify(doc).length,
    durationMs: 0,
  });
  return doc;
}

/* ------------------------------------------------------------------ */
/* Autosave                                                            */
/* ------------------------------------------------------------------ */

export type AutosaveStatus = 'pending' | 'saving' | 'saved' | 'error';

export interface Autosaver {
  /** Call after every edit; saves `delay` ms after the last call (max `maxWait`). */
  schedule(): void;
  /** Save immediately if anything is pending. */
  flush(trigger?: SaveTrigger): Promise<void>;
  dispose(): void;
}

export function createAutosaver(
  getDoc: () => WorldDoc | null,
  opts: { delay?: number; maxWait?: number; onStatus?: (s: AutosaveStatus) => void } = {},
): Autosaver {
  const delay = opts.delay ?? 700;
  const maxWait = opts.maxWait ?? 1800;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let firstPendingAt: number | null = null;

  const run = async (trigger: SaveTrigger) => {
    if (timer) clearTimeout(timer);
    timer = null;
    firstPendingAt = null;
    const doc = getDoc();
    if (!doc) return;
    opts.onStatus?.('saving');
    try {
      await saveWorld(doc, trigger);
      if (!timer) opts.onStatus?.('saved');
    } catch (err) {
      opts.onStatus?.('error');
      log.error.boundary({ message: `autosave failed: ${String(err)}`, componentStack: 'createAutosaver' });
    }
  };

  return {
    schedule() {
      const now = Date.now();
      firstPendingAt ??= now;
      opts.onStatus?.('pending');
      if (timer) clearTimeout(timer);
      const wait = Math.max(0, Math.min(delay, firstPendingAt + maxWait - now));
      timer = setTimeout(() => void run('autosave'), wait);
    },
    flush(trigger = 'autosave') {
      if (timer || trigger === 'manual') return run(trigger);
      return whenIdle();
    },
    dispose() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
