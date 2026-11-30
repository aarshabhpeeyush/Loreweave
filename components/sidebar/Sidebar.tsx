'use client';
import { useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import { useReactFlow } from '@xyflow/react';
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import { ENTITY_META, ENTITY_TYPES, type EntityType } from '@/lib/schemas/entities';
import { TYPE_ICONS } from '@/components/nodes/typeIcons';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import { DND_ENTITY, DND_TYPE } from '@/components/canvas/Board';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { typeColor } from '@/lib/theme';

/** Locations are shown as a nested tree (country → state → city) unless searching. */
function orderItems(type: EntityType, items: AppNode[], flat: boolean): { node: AppNode; depth: number }[] {
  if (type !== 'location' || flat) return items.map((node) => ({ node, depth: 0 }));
  const ids = new Set(items.map((n) => n.id));
  const kids = new Map<string | null, AppNode[]>();
  for (const n of items) {
    const parent = n.data.type === 'location' && n.data.parentId && ids.has(n.data.parentId) ? n.data.parentId : null;
    kids.set(parent, [...(kids.get(parent) ?? []), n]);
  }
  const out: { node: AppNode; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const n of kids.get(parent) ?? []) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ node: n, depth });
      walk(n.id, depth + 1);
    }
  };
  walk(null, 0);
  for (const n of items) if (!seen.has(n.id)) out.push({ node: n, depth: 0 });
  return out;
}

/**
 * Collapsible navigator: drag-to-canvas palette, fuzzy search, type filters and
 * the world tree (entities grouped by type).
 */
export function Sidebar() {
  const nodes = useCanvasStore((s) => s.nodes);
  const theme = useCanvasStore((s) => s.theme);
  const addEntity = useCanvasStore((s) => s.addEntity);
  const select = useCanvasStore((s) => s.select);
  const { screenToFlowPosition, setCenter, getZoom } = useReactFlow();
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Set<EntityType>>(new Set());
  const [closedGroups, setClosedGroups] = useState<Set<EntityType>>(new Set());

  const fuse = useMemo(
    () =>
      new Fuse(nodes, {
        keys: [
          { name: 'data.name', weight: 3 },
          { name: 'data.tagline', weight: 1 },
          { name: 'data.tags', weight: 1.5 },
          { name: 'data.customFields.value', weight: 0.5 },
        ],
        threshold: 0.4,
        ignoreLocation: true,
      }),
    [nodes],
  );

  const visible: AppNode[] = useMemo(() => {
    const base = query.trim() ? fuse.search(query.trim()).map((r) => r.item) : [...nodes].sort((a, b) => a.data.name.localeCompare(b.data.name));
    return filters.size ? base.filter((n) => filters.has(n.data.type)) : base;
  }, [nodes, query, fuse, filters]);

  const grouped = useMemo(() => {
    const m = new Map<EntityType, AppNode[]>();
    for (const n of visible) m.set(n.data.type, [...(m.get(n.data.type) ?? []), n]);
    return m;
  }, [visible]);

  const addAtCenter = (type: EntityType) => {
    const board = document.querySelector('[data-testid="board"]')?.getBoundingClientRect();
    const p = board
      ? screenToFlowPosition({ x: board.left + board.width / 2, y: board.top + board.height / 2 })
      : { x: 0, y: 0 };
    const jitter = () => Math.round((Math.random() - 0.5) * 80);
    addEntity(type, { x: p.x - 110 + jitter(), y: p.y - 60 + jitter() }, 'sidebar');
  };

  const focus = (n: AppNode) => {
    select([n.id]);
    setCenter(n.position.x + 110, n.position.y + 60, { zoom: Math.max(getZoom(), 0.9), duration: 400 });
  };

  if (collapsed) {
    return (
      <div className="flex h-full w-11 flex-col items-center border-r border-ink-700 bg-ink-900 py-2">
        <button className="rounded p-1.5 text-ink-300 hover:bg-ink-700" onClick={() => setCollapsed(false)} aria-label="Expand sidebar">
          <PanelLeftOpen className="h-4 w-4" />
        </button>
        <div className="mt-3 flex flex-col gap-1">
          {ENTITY_TYPES.map((t) => {
            const Icon = TYPE_ICONS[t];
            return (
              <button
                key={t}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(DND_TYPE, t);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => addAtCenter(t)}
                className="rounded p-1.5 hover:bg-ink-700"
                title={`Add ${ENTITY_META[t].label}`}
                style={{ color: typeColor(theme, t) }}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-ink-700 bg-ink-900" data-testid="sidebar">
      <div className="flex items-center justify-between px-3 pb-1 pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Add to canvas</span>
        <button className="rounded p-1 text-ink-400 hover:bg-ink-700" onClick={() => setCollapsed(true)} aria-label="Collapse sidebar">
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1 px-3 pb-3">
        {ENTITY_TYPES.map((t) => {
          const Icon = TYPE_ICONS[t];
          return (
            <button
              key={t}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_TYPE, t);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => addAtCenter(t)}
              className="flex cursor-grab flex-col items-center gap-1 rounded-md border border-ink-700 bg-ink-800 px-1 py-2 text-[10px] text-ink-200 hover:border-ink-500 active:cursor-grabbing"
              title={`Drag onto the canvas or click to add a ${ENTITY_META[t].label}`}
              data-testid={`palette-${t}`}
            >
              <Icon className="h-4 w-4" style={{ color: typeColor(theme, t) }} />
              <span className="w-full truncate text-center">{ENTITY_META[t].label}</span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-ink-700 px-3 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-ink-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search entities…"
            className="pl-7 pr-7"
            aria-label="Search entities"
          />
          {query ? (
            <button className="absolute right-1.5 top-1.5 rounded p-0.5 text-ink-400 hover:text-ink-100" onClick={() => setQuery('')} aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {ENTITY_TYPES.map((t) => {
            const on = filters.has(t);
            return (
              <button
                key={t}
                onClick={() => {
                  const next = new Set(filters);
                  if (on) next.delete(t);
                  else next.add(t);
                  setFilters(next);
                }}
                className={cn('rounded-full border px-2 py-0.5 text-[10px]', on ? 'text-ink-950' : 'border-ink-700 text-ink-300 hover:border-ink-500')}
                style={on ? { background: typeColor(theme, t), borderColor: typeColor(theme, t) } : undefined}
                aria-pressed={on}
              >
                {ENTITY_META[t].plural}
              </button>
            );
          })}
        </div>
      </div>

      <nav className="mt-2 flex-1 overflow-y-auto px-2 pb-4" aria-label="World tree">
        {visible.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-ink-500">{nodes.length ? 'No matches.' : 'No entities yet.'}</div>
        ) : null}
        {ENTITY_TYPES.filter((t) => grouped.has(t)).map((t) => {
          const items = grouped.get(t)!;
          const open = !closedGroups.has(t) || !!query;
          const Icon = TYPE_ICONS[t];
          return (
            <div key={t} className="mb-1">
              <button
                className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] font-semibold uppercase tracking-wide text-ink-400 hover:bg-ink-800"
                onClick={() => {
                  const next = new Set(closedGroups);
                  if (next.has(t)) next.delete(t);
                  else next.add(t);
                  setClosedGroups(next);
                }}
              >
                {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                <Icon className="h-3 w-3" style={{ color: typeColor(theme, t) }} />
                {ENTITY_META[t].plural}
                <span className="ml-auto text-ink-500">{items.length}</span>
              </button>
              {open
                ? orderItems(t, items, !!query).map(({ node: n, depth }) => (
                    <button
                      key={n.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DND_ENTITY, n.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => focus(n)}
                      style={{ paddingLeft: 28 + depth * 14 }}
                      className={cn(
                        'block w-full truncate rounded px-2 py-1 text-left text-sm',
                        n.selected ? 'bg-ink-700 text-ink-100' : 'text-ink-200 hover:bg-ink-800',
                      )}
                      title={n.data.tagline || n.data.name}
                      data-testid="sidebar-entity"
                    >
                      {depth ? <span className="mr-1 text-ink-600">└</span> : null}
                      {n.data.name || 'Untitled'}
                    </button>
                  ))
                : null}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
