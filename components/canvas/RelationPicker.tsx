'use client';
import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { RELATION_META, validRelations, type Entity, type RelationOption } from '@/lib/schemas/entities';

/**
 * Pops up right after you connect two nodes: pick what the relationship is.
 * Only relationships that make sense for the two entity types are offered.
 */
export function RelationPicker({
  source,
  target,
  position,
  onPick,
  onCancel,
}: {
  source: Entity;
  target: Entity;
  position: { x: number; y: number };
  onPick: (opt: RelationOption, label: string) => void;
  onCancel: () => void;
}) {
  const options = useMemo(() => validRelations(source.type, target.type), [source.type, target.type]);
  const [custom, setCustom] = useState('');
  const [filter, setFilter] = useState('');
  const shown = options.filter((o) => o.type !== 'custom' && RELATION_META[o.type].label.includes(filter.toLowerCase()));
  const groups = new Map<string, RelationOption[]>();
  for (const o of shown) groups.set(RELATION_META[o.type].group, [...(groups.get(RELATION_META[o.type].group) ?? []), o]);

  return (
    <div
      role="dialog"
      aria-label="Choose relationship"
      data-testid="relation-picker"
      className="nodrag nowheel absolute z-30 w-72 rounded-xl border border-ink-600 bg-ink-900 p-2.5 shadow-2xl"
      style={{ left: position.x, top: position.y }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <div className="mb-2 flex items-start gap-2">
        <div className="min-w-0 flex-1 text-xs text-ink-300">
          How is <b className="text-ink-100">{source.name}</b> connected to <b className="text-ink-100">{target.name}</b>?
        </div>
        <button onClick={onCancel} className="rounded p-0.5 text-ink-400 hover:bg-ink-700 hover:text-ink-100" aria-label="Cancel">
          <X className="h-4 w-4" />
        </button>
      </div>
      {options.length > 6 ? (
        <input
          autoFocus
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter…"
          className="mb-2 h-7 w-full rounded-md border border-ink-600 bg-ink-950 px-2 text-xs text-ink-100 focus:outline-none"
        />
      ) : null}
      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {[...groups.entries()].map(([group, opts]) => (
          <div key={group}>
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">{group}</div>
            <div className="flex flex-wrap gap-1">
              {opts.map((o) => {
                const [a, b] = o.reversed ? [target.name, source.name] : [source.name, target.name];
                return (
                  <button
                    key={o.type}
                    onClick={() => onPick(o, '')}
                    title={`${a} ${RELATION_META[o.type].label} ${b}`}
                    className="rounded-full border px-2 py-1 text-[11px] hover:brightness-125"
                    style={{ borderColor: `${RELATION_META[o.type].color}88`, color: RELATION_META[o.type].color, background: `${RELATION_META[o.type].color}14` }}
                    data-testid={`rel-${o.type}`}
                  >
                    {o.reversed ? '← ' : ''}
                    {RELATION_META[o.type].label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <form
        className="mt-2 flex gap-1 border-t border-ink-700 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (custom.trim()) onPick({ type: 'custom', reversed: false }, custom.trim());
        }}
      >
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Or type your own…"
          className="h-7 min-w-0 flex-1 rounded-md border border-ink-600 bg-ink-950 px-2 text-xs text-ink-100 focus:outline-none"
          aria-label="Custom relationship"
        />
        <button type="submit" className="rounded-md bg-accent px-2 text-xs font-medium text-ink-950 disabled:opacity-40" disabled={!custom.trim()}>
          Add
        </button>
      </form>
    </div>
  );
}
