/**
 * Optional, strictly opt-in cloud sync with Supabase.
 *
 * Nothing in this module runs unless:
 *   1. NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set, and
 *   2. the user has switched sync on in Settings.
 *
 * Conflict resolution (per world), relative to the last successful sync:
 *   - only local changed  -> push
 *   - only remote changed -> pull
 *   - both changed        -> newest wins, the other version is kept as a
 *                            "(conflict copy)" world so nothing is lost.
 */
import { nanoid } from 'nanoid';
import { AssetSchema, WorldDocSchema, type AssetRecord, type WorldDoc } from '@/lib/schemas/entities';
import { db, importWorld, listAssets, saveWorld, whenIdle } from './localStore';
import { log } from '@/lib/logger';

const SETTINGS_KEY = 'loreweave:sync';

export interface SyncSettings {
  enabled: boolean;
  lastSyncedAt: Record<string, number>;
}

export function isSyncConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getSyncSettings(): SyncSettings {
  if (typeof localStorage === 'undefined') return { enabled: false, lastSyncedAt: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return { enabled: raw.enabled === true, lastSyncedAt: raw.lastSyncedAt ?? {} };
  } catch {
    return { enabled: false, lastSyncedAt: {} };
  }
}

export function setSyncSettings(s: SyncSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export type SyncAction = 'push' | 'pull' | 'noop' | 'conflict';

export interface Resolution {
  action: SyncAction;
  /** Which copy ends up as the canonical version. */
  winner: 'local' | 'remote' | null;
  strategy: 'push-local' | 'pull-remote' | 'unchanged' | 'newest-wins-keep-copy';
}

/** Pure conflict resolution — exported for tests. */
export function resolveConflict(
  local: Pick<WorldDoc, 'updatedAt'> | null,
  remote: Pick<WorldDoc, 'updatedAt'> | null,
  lastSyncedAt: number,
): Resolution {
  if (local && !remote) return { action: 'push', winner: 'local', strategy: 'push-local' };
  if (!local && remote) return { action: 'pull', winner: 'remote', strategy: 'pull-remote' };
  if (!local || !remote) return { action: 'noop', winner: null, strategy: 'unchanged' };
  if (local.updatedAt === remote.updatedAt) return { action: 'noop', winner: null, strategy: 'unchanged' };
  const localChanged = local.updatedAt > lastSyncedAt;
  const remoteChanged = remote.updatedAt > lastSyncedAt;
  if (localChanged && remoteChanged) {
    return {
      action: 'conflict',
      winner: local.updatedAt >= remote.updatedAt ? 'local' : 'remote',
      strategy: 'newest-wins-keep-copy',
    };
  }
  if (localChanged) return { action: 'push', winner: 'local', strategy: 'push-local' };
  if (remoteChanged) return { action: 'pull', winner: 'remote', strategy: 'pull-remote' };
  return { action: 'noop', winner: null, strategy: 'unchanged' };
}

async function client() {
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
}

interface RemoteWorldRow {
  id: string;
  doc: unknown;
  updated_at: number;
}

export interface SyncReport {
  pushed: number;
  pulled: number;
  conflicts: number;
  errors: string[];
}

/** Two-way sync of every world. No-op unless configured AND enabled. */
export async function syncNow(): Promise<SyncReport> {
  const report: SyncReport = { pushed: 0, pulled: 0, conflicts: 0, errors: [] };
  const settings = getSyncSettings();
  if (!isSyncConfigured() || !settings.enabled) {
    report.errors.push('Sync is not enabled.');
    return report;
  }
  await whenIdle();
  const sb = await client();

  const { data: remoteRows, error } = await sb.from('loreweave_worlds').select('id, doc, updated_at');
  if (error) {
    log.sync.pull({ records: 0, conflicts: 0, resolution: 'aborted', error: error.message });
    report.errors.push(error.message);
    return report;
  }
  const remote = new Map<string, WorldDoc>();
  for (const row of (remoteRows ?? []) as RemoteWorldRow[]) {
    const parsed = WorldDocSchema.safeParse(row.doc);
    if (parsed.success) remote.set(row.id, parsed.data);
  }
  const locals = await db().worlds.toArray();
  const local = new Map(locals.map((w) => [w.id, w]));
  const ids = new Set([...remote.keys(), ...local.keys()]);

  const toPush: WorldDoc[] = [];
  const toPull: WorldDoc[] = [];
  for (const id of ids) {
    const l = local.get(id) ?? null;
    const r = remote.get(id) ?? null;
    const res = resolveConflict(l, r, settings.lastSyncedAt[id] ?? 0);
    if (res.action === 'push' && l) toPush.push(l);
    else if (res.action === 'pull' && r) toPull.push(r);
    else if (res.action === 'conflict' && l && r) {
      report.conflicts++;
      const loser = res.winner === 'local' ? r : l;
      const copy: WorldDoc = { ...loser, id: nanoid(12), name: `${loser.name} (conflict copy)` };
      await saveWorld(copy, 'import');
      toPush.push(copy);
      if (res.winner === 'local') toPush.push(l);
      else toPull.push(r);
    }
  }

  // push
  for (const w of toPush) {
    const assets = await listAssets(w.id);
    const { error: e1 } = await sb.from('loreweave_worlds').upsert({ id: w.id, doc: w, updated_at: w.updatedAt });
    const { error: e2 } = assets.length
      ? await sb.from('loreweave_assets').upsert(
          assets.map((a) => ({ world_id: a.worldId, id: a.id, record: a })),
          { onConflict: 'world_id,id' },
        )
      : { error: null };
    if (e1 || e2) report.errors.push((e1 ?? e2)!.message);
    else {
      report.pushed++;
      settings.lastSyncedAt[w.id] = w.updatedAt;
    }
  }
  log.sync.push({ records: report.pushed, conflicts: report.conflicts, resolution: 'newest-wins-keep-copy', error: report.errors[0] });

  // pull
  for (const w of toPull) {
    const { data: assetRows } = await sb.from('loreweave_assets').select('record').eq('world_id', w.id);
    const assets: AssetRecord[] = [];
    for (const row of (assetRows ?? []) as { record: unknown }[]) {
      const a = AssetSchema.safeParse(row.record);
      if (a.success) assets.push(a.data);
    }
    await db().worlds.delete(w.id);
    await importWorld(w, assets);
    report.pulled++;
    settings.lastSyncedAt[w.id] = w.updatedAt;
  }
  log.sync.pull({ records: report.pulled, conflicts: report.conflicts, resolution: 'newest-wins-keep-copy' });

  setSyncSettings(settings);
  return report;
}

/** SQL for the two tables sync expects (shown in README / settings). */
export const SYNC_SQL = `create table if not exists loreweave_worlds (
  id text primary key,
  doc jsonb not null,
  updated_at bigint not null
);
create table if not exists loreweave_assets (
  world_id text not null,
  id text not null,
  record jsonb not null,
  primary key (world_id, id)
);`;
