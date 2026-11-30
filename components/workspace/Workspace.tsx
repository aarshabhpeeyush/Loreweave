'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ReactFlowProvider } from '@xyflow/react';
import { Board } from '@/components/canvas/Board';
import { Toolbar } from '@/components/canvas/Toolbar';
import { ConfirmDeleteDialog } from '@/components/canvas/ConfirmDeleteDialog';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { EntityInspector } from '@/components/sidebar/EntityInspector';
import { FamilyBoardDialog } from '@/components/family/FamilyBoardDialog';
import { MapEditorDialog } from '@/components/map/MapEditor';
import { ThemePanel } from '@/components/canvas/ThemePanel';
import { themeVars } from '@/lib/theme';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { createAutosaver, loadWorld, type Autosaver } from '@/lib/persistence/localStore';

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

/** The whiteboard workspace: loads a world, wires autosave and keyboard shortcuts. */
export default function Workspace({ worldId }: { worldId: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [issues, setIssues] = useState<string[]>([]);
  const saver = useRef<Autosaver | null>(null);
  const wide = useMediaQuery('(min-width: 1024px)');
  const theme = useCanvasStore((s) => s.theme);

  // Apply the board theme at the document root so dialogs (rendered in portals) pick it up too.
  useEffect(() => {
    const root = document.documentElement;
    const vars = themeVars(theme) as Record<string, string>;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    root.classList.toggle('lw-glass', theme.cardStyle === 'glass');
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
      root.classList.remove('lw-glass');
    };
  }, [theme]);

  // Load + autosave lifecycle
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | null = null;
    const store = useCanvasStore;

    loadWorld(worldId).then((report) => {
      if (cancelled) return;
      if (!report.doc) {
        setState('missing');
        return;
      }
      store.getState().load(report.doc);
      setIssues(report.result === 'repaired' ? report.issues : []);
      const autosaver = createAutosaver(() => store.getState().toDoc(), {
        onStatus: (s) => store.getState().setSaveStatus(s),
      });
      saver.current = autosaver;
      // Persist any repairs made during the integrity check.
      if (report.result === 'repaired') autosaver.schedule();
      let lastRevision = store.getState().revision;
      unsub = store.subscribe((s) => {
        if (s.revision !== lastRevision) {
          lastRevision = s.revision;
          autosaver.schedule();
        }
      });
      setState('ready');
    });

    const flush = () => void saver.current?.flush();
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      unsub?.();
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      const s = saver.current;
      saver.current = null;
      if (s) {
        void s.flush();
        s.dispose();
      }
    };
  }, [worldId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const dialogOpen = !!document.querySelector('[role="dialog"]');
      if (mod && e.key.toLowerCase() === 'z' && !isTyping(e.target)) {
        e.preventDefault();
        if (e.shiftKey) useCanvasStore.getState().redo();
        else useCanvasStore.getState().undo();
      } else if (mod && e.key.toLowerCase() === 'y' && !isTyping(e.target)) {
        e.preventDefault();
        useCanvasStore.getState().redo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saver.current?.flush('manual');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !isTyping(e.target) && !dialogOpen) {
        const s = useCanvasStore.getState();
        const nodeIds = s.nodes.filter((n) => n.selected).map((n) => n.id);
        const edgeIds = s.edges.filter((ed) => ed.selected).map((ed) => ed.id);
        if (nodeIds.length) {
          e.preventDefault();
          s.requestDelete(nodeIds);
        } else if (edgeIds.length) {
          e.preventDefault();
          s.deleteEdges(edgeIds);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (state === 'loading') {
    return <div className="flex h-screen items-center justify-center text-ink-400">Opening world…</div>;
  }
  if (state === 'missing') {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-ink-300">
        <p>This world doesn&apos;t exist in this browser.</p>
        <Link href="/" className="text-accent underline">
          Back to all worlds
        </Link>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <ReactFlowProvider>
        <div className="flex h-[100dvh] flex-col">
          <Toolbar onSaveNow={() => saver.current?.flush('manual') ?? Promise.resolve()} />
          {issues.length ? (
            <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-950/40 px-3 py-1 text-xs text-amber-200">
              Repaired on load: {issues.slice(0, 3).join('; ')}
              {issues.length > 3 ? ` (+${issues.length - 3} more)` : ''}
              <button className="ml-auto underline" onClick={() => setIssues([])}>
                Dismiss
              </button>
            </div>
          ) : null}
          <div className="flex min-h-0 flex-1">
            <Sidebar />
            <main className="relative min-w-0 flex-1">
              <Board />
            </main>
            {wide ? <EntityInspector /> : null}
          </div>
          {wide ? null : <MobileInspector />}
        </div>
        <ConfirmDeleteDialog />
        <FamilyBoardDialog />
        <MapEditorDialog />
        <ThemePanel />
      </ReactFlowProvider>
    </ErrorBoundary>
  );
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => typeof window === 'undefined' || window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

/** On narrow screens (tablets in portrait) the inspector becomes a bottom sheet. */
function MobileInspector() {
  const hasSelection = useCanvasStore((s) => s.nodes.some((n) => n.selected) || s.edges.some((e) => e.selected));
  if (!hasSelection) return null;
  return (
    <div className="max-h-[45dvh] overflow-y-auto border-t border-ink-700 [&>aside]:h-auto [&>aside]:w-full [&>aside]:border-l-0">
      <EntityInspector />
    </div>
  );
}
