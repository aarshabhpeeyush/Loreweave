/**
 * Structured logging utility.
 *
 * Every record is { ts, level, event, data }. Records are kept in an in-memory
 * ring buffer (inspect with `window.__loreweaveLogs()` in the browser) and
 * printed to the console (info+ in development, warn+ in production).
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogRecord {
  ts: string;
  level: LogLevel;
  event: string;
  data: Record<string, unknown>;
}

type Listener = (record: LogRecord) => void;

const MAX_RECORDS = 500;
const records: LogRecord[] = [];
const listeners = new Set<Listener>();
let lastAction = 'none';

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const printThreshold: LogLevel =
  typeof process !== 'undefined' && process.env.NODE_ENV === 'production' ? 'warn' : 'info';
const silent = typeof process !== 'undefined' && process.env.VITEST === 'true';

function emit(level: LogLevel, event: string, data: Record<string, unknown>): LogRecord {
  const record: LogRecord = { ts: new Date().toISOString(), level, event, data };
  records.push(record);
  if (records.length > MAX_RECORDS) records.shift();
  listeners.forEach((l) => l(record));
  if (!silent && LEVEL_ORDER[level] >= LEVEL_ORDER[printThreshold]) {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info;
    fn(`[loreweave] ${event}`, data);
  }
  return record;
}

export type SaveTrigger = 'autosave' | 'manual' | 'import';
export type CreateSource = 'sidebar' | 'canvas' | 'import' | 'toolbar';
export type IntegrityResult = 'ok' | 'repaired' | 'failed';

export const log = {
  entity: {
    create: (d: { type: string; id: string; worldId: string | null; source: CreateSource }) =>
      emit('info', 'entity.create', d),
    update: (d: { id: string; fields: string[] }) =>
      emit('debug', 'entity.update', { ...d, timestamp: Date.now() }),
    delete: (d: { id: string; type: string; cascadeCount: number }) => emit('info', 'entity.delete', d),
  },
  edge: {
    connect: (d: { source: string; target: string; relationType: string; id: string }) =>
      emit('info', 'edge.connect', d),
    /** Rejected or invalid connection attempt. */
    rejected: (d: { source: string; target: string; relationType: string; reason: string }) =>
      emit('warn', 'edge.connect', { ...d, rejected: true }),
  },
  canvas: {
    save: (d: { worldId: string; trigger: SaveTrigger; nodeCount: number; edgeCount: number; bytes: number; durationMs: number }) =>
      emit('info', 'canvas.save', d),
    load: (d: { worldId: string; durationMs: number; integrity: IntegrityResult; issues: string[] }) =>
      emit(d.integrity === 'ok' ? 'info' : 'warn', 'canvas.load', d),
  },
  sync: {
    push: (d: { records: number; conflicts: number; resolution: string; error?: string }) =>
      emit(d.error ? 'error' : 'info', 'sync.push', d),
    pull: (d: { records: number; conflicts: number; resolution: string; error?: string }) =>
      emit(d.error ? 'error' : 'info', 'sync.pull', d),
  },
  export: (d: { format: 'json' | 'markdown' | 'png' | 'import'; entityCount: number; outcome: 'success' | 'failure'; error?: string }) =>
    emit(d.outcome === 'success' ? 'info' : 'error', 'export', d),
  error: {
    boundary: (d: { message: string; componentStack: string }) =>
      emit('error', 'error.boundary', { ...d, lastAction }),
  },
  /** Breadcrumb of the latest user action, attached to error reports. */
  action(name: string) {
    lastAction = name;
    emit('debug', 'user.action', { name });
  },
  getLastAction: () => lastAction,
  getRecords: (): readonly LogRecord[] => records,
  clear() {
    records.length = 0;
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

if (typeof window !== 'undefined') {
  (window as unknown as { __loreweaveLogs: () => readonly LogRecord[] }).__loreweaveLogs = () => records;
}
