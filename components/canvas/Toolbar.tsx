'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useReactFlow } from '@xyflow/react';
import { BookOpen, Check, CloudOff, Download, Grid3x3, Home, Loader2, Palette, Redo2, Undo2, AlertTriangle } from 'lucide-react';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { listAssets, whenIdle } from '@/lib/persistence/localStore';
import { downloadFile, slugify, toJson, toMarkdown, toPng } from '@/lib/export/exporter';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function Toolbar({ onSaveNow }: { onSaveNow: () => Promise<void> }) {
  const worldId = useCanvasStore((s) => s.worldId);
  const name = useCanvasStore((s) => s.worldName);
  const rename = useCanvasStore((s) => s.renameWorld);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const canUndo = useCanvasStore((s) => s.past.length > 0);
  const canRedo = useCanvasStore((s) => s.future.length > 0);
  const saveStatus = useCanvasStore((s) => s.saveStatus);
  const snap = useCanvasStore((s) => s.snapToGrid);
  const toggleSnap = useCanvasStore((s) => s.toggleSnap);
  const openThemePanel = useCanvasStore((s) => s.openThemePanel);
  const { getNodes } = useReactFlow();
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);

  const doExport = async (format: 'json' | 'markdown' | 'png') => {
    setMenu(false);
    const doc = useCanvasStore.getState().toDoc();
    if (!doc) return;
    setBusy(true);
    try {
      const base = slugify(doc.name);
      if (format === 'json') {
        await onSaveNow();
        downloadFile(`${base}.loreweave.json`, toJson(doc, await listAssets(doc.id)), 'application/json');
      } else if (format === 'markdown') {
        downloadFile(`${base}.md`, toMarkdown(doc), 'text/markdown');
      } else {
        const nodes = getNodes();
        if (!nodes.length) return;
        downloadFile(`${base}.png`, await toPng(nodes, nodes.length), 'image/png');
      }
    } finally {
      setBusy(false);
    }
  };

  const status = {
    idle: { icon: <Check className="h-3.5 w-3.5" />, text: 'Saved locally', cls: 'text-ink-400' },
    saved: { icon: <Check className="h-3.5 w-3.5" />, text: 'Saved locally', cls: 'text-emerald-400' },
    pending: { icon: <CloudOff className="h-3.5 w-3.5" />, text: 'Unsaved…', cls: 'text-amber-300' },
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: 'Saving…', cls: 'text-amber-300' },
    error: { icon: <AlertTriangle className="h-3.5 w-3.5" />, text: 'Save failed', cls: 'text-red-400' },
  }[saveStatus];

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-ink-700 bg-ink-900 px-3">
      <Link href="/" onClick={() => void whenIdle()} className="rounded p-1.5 text-ink-300 hover:bg-ink-700 hover:text-ink-100" aria-label="All worlds">
        <Home className="h-4 w-4" />
      </Link>
      <input
        value={name}
        onChange={(e) => rename(e.target.value)}
        className="min-w-0 max-w-[280px] flex-1 rounded bg-transparent px-1.5 py-1 font-display text-lg text-ink-100 hover:bg-ink-800 focus:bg-ink-800 focus:outline-none"
        aria-label="World name"
      />
      <span className={cn('hidden items-center gap-1 text-xs sm:flex', status.cls)} data-testid="save-status" data-status={saveStatus}>
        {status.icon}
        {status.text}
      </span>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={undo} disabled={!canUndo} title="Undo (Ctrl/⌘+Z)" aria-label="Undo">
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={redo} disabled={!canRedo} title="Redo (Ctrl/⌘+Shift+Z)" aria-label="Redo">
          <Redo2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSnap}
          title={snap ? 'Snap to grid: on' : 'Snap to grid: off'}
          aria-pressed={snap}
          className={snap ? 'text-accent' : undefined}
        >
          <Grid3x3 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => openThemePanel(true)} title="Board style" data-testid="open-style">
          <Palette className="h-4 w-4" /> <span className="hidden md:inline">Style</span>
        </Button>
        <Link
          href={`/world/${worldId}/wiki`}
          onClick={() => void whenIdle()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-ink-200 hover:bg-ink-700"
        >
          <BookOpen className="h-4 w-4" /> <span className="hidden md:inline">Wiki</span>
        </Link>
        <div className="relative">
          <Button variant="secondary" size="sm" onClick={() => setMenu((m) => !m)} disabled={busy} aria-haspopup="menu" aria-expanded={menu}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Export
          </Button>
          {menu ? (
            <div role="menu" className="absolute right-0 top-9 z-20 w-44 overflow-hidden rounded-md border border-ink-600 bg-ink-800 shadow-xl">
              {(
                [
                  ['json', 'World file (.json)'],
                  ['markdown', 'Markdown (.md)'],
                  ['png', 'Image (.png)'],
                ] as const
              ).map(([f, label]) => (
                <button key={f} role="menuitem" className="block w-full px-3 py-2 text-left text-sm text-ink-200 hover:bg-ink-700" onClick={() => void doExport(f)}>
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
