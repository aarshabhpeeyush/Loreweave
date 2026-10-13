'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Cloud, Github, Globe2, Plus, Settings, Sparkles, Trash2, Upload } from 'lucide-react';
import { createWorld, deleteWorld, importWorld, listWorlds, saveWorld, type WorldSummary } from '@/lib/persistence/localStore';
import { ImportError, parseJson } from '@/lib/export/exporter';
import { buildSampleWorld } from '@/lib/sampleWorld';
import { getSyncSettings, isSyncConfigured, setSyncSettings, syncNow, SYNC_SQL } from '@/lib/persistence/sync';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { timeAgo } from '@/lib/utils';

export default function Home() {
  const router = useRouter();
  const [worlds, setWorlds] = useState<WorldSummary[] | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<WorldSummary | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => listWorlds().then(setWorlds);
  useEffect(() => {
    void refresh();
  }, []);

  const create = async () => {
    const w = await createWorld(name);
    router.push(`/world/${w.id}`);
  };

  const createSample = async () => {
    const doc = buildSampleWorld();
    await saveWorld(doc, 'manual');
    router.push(`/world/${doc.id}`);
  };

  const onImport = async (file: File) => {
    try {
      const bundle = parseJson(await file.text());
      const doc = await importWorld(bundle.world, bundle.assets);
      setError(null);
      router.push(`/world/${doc.id}`);
    } catch (e) {
      setError(e instanceof ImportError ? e.message : `Import failed: ${String(e)}`);
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Globe2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-3xl text-ink-100">Loreweave</h1>
          <p className="text-sm text-ink-400">A node-based canvas for building worlds. Everything stays in your browser.</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setSettingsOpen(true)}>
            <Settings className="h-4 w-4" /> Settings
          </Button>
          {process.env.NEXT_PUBLIC_REPO_URL ? (
            <a
              href={process.env.NEXT_PUBLIC_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs text-ink-300 hover:bg-ink-700"
            >
              <Github className="h-4 w-4" /> Source
            </a>
          ) : null}
        </div>
      </header>

      <section className="mt-8 rounded-xl border border-ink-700 bg-ink-900 p-4">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name your new world…" className="h-9 text-base" aria-label="World name" />
          <Button type="submit" data-testid="create-world">
            <Plus className="h-4 w-4" /> Create world
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void createSample()}>
            <Sparkles className="h-3.5 w-3.5" /> Open a sample world
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" /> Import .json
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            data-testid="import-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void onImport(f);
            }}
          />
        </div>
        {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-400">Your worlds</h2>
        {worlds === null ? (
          <p className="text-sm text-ink-500">Loading…</p>
        ) : worlds.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-700 p-8 text-center text-sm text-ink-400">
            No worlds yet. Create one above, or open the sample world to explore.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {worlds.map((w) => (
              <li key={w.id} className="group relative rounded-xl border border-ink-700 bg-ink-900 transition hover:border-accent/60">
                <Link href={`/world/${w.id}`} className="block p-4" data-testid="world-card">
                  <div className="font-display text-lg text-ink-100">{w.name}</div>
                  <div className="mt-1 text-xs text-ink-400">
                    {w.nodeCount} entit{w.nodeCount === 1 ? 'y' : 'ies'} · edited {timeAgo(w.updatedAt)}
                  </div>
                </Link>
                <button
                  className="absolute right-2 top-2 rounded p-1.5 text-ink-500 opacity-0 hover:bg-ink-700 hover:text-red-300 focus:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"
                  onClick={() => setToDelete(w)}
                  aria-label={`Delete ${w.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="mt-16 text-center text-xs text-ink-500">MIT licensed · works offline · no account needed</footer>

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        {toDelete ? (
          <DialogContent title={`Delete “${toDelete.name}”?`} description="This permanently removes the world and its images from this browser. Export it first if you want a backup.">
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setToDelete(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await deleteWorld(toDelete.id);
                  setToDelete(null);
                  void refresh();
                }}
              >
                Delete world
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} onSynced={refresh} />
    </div>
  );
}

function SettingsDialog({ open, onOpenChange, onSynced }: { open: boolean; onOpenChange: (o: boolean) => void; onSynced: () => void }) {
  const configured = isSyncConfigured();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    if (open) setEnabled(getSyncSettings().enabled);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <DialogContent title="Settings" description="Loreweave is local-first. Cloud sync is optional and off by default." className="max-w-lg">
          <div className="space-y-3 text-sm text-ink-200">
            <div className="flex items-center gap-2 font-semibold">
              <Cloud className="h-4 w-4 text-accent" /> Cloud sync (Supabase)
            </div>
            {configured ? (
              <>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => {
                      setEnabled(e.target.checked);
                      setSyncSettings({ ...getSyncSettings(), enabled: e.target.checked });
                    }}
                  />
                  Sync my worlds to the configured Supabase project
                </label>
                <Button
                  size="sm"
                  disabled={!enabled || busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const r = await syncNow();
                      setResult(
                        r.errors.length
                          ? `Error: ${r.errors[0]}`
                          : `Pushed ${r.pushed}, pulled ${r.pulled}, conflicts ${r.conflicts} (kept as copies).`,
                      );
                      onSynced();
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Sync now
                </Button>
                {result ? <p className="text-xs text-ink-300">{result}</p> : null}
              </>
            ) : (
              <>
                <p className="text-ink-400">
                  Not configured. To enable, set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then
                  create these tables:
                </p>
                <pre className="max-h-40 overflow-auto rounded bg-ink-950 p-2 text-[11px] text-ink-300">{SYNC_SQL}</pre>
              </>
            )}
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
