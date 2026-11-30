'use client';
import type { ReactNode } from 'react';
import { ENTITY_META, type Entity } from '@/lib/schemas/entities';
import { TYPE_ICONS } from './typeIcons';
import { NodeHandles } from './NodeHandles';
import { useAssetUrl } from '@/lib/hooks/useAssetUrl';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { cn } from '@/lib/utils';
import { useTypeColor } from '@/lib/hooks/useTheme';

/** Compact node used by non-card entity types. */
export function CompactNode({
  entity,
  selected,
  lines,
  className,
  children,
}: {
  entity: Entity;
  selected?: boolean;
  lines?: (string | null | undefined | false)[];
  className?: string;
  children?: ReactNode;
}) {
  const worldId = useCanvasStore((s) => s.worldId);
  const img = useAssetUrl(worldId, entity.imageId);
  const meta = { ...ENTITY_META[entity.type], color: useTypeColor(entity.type) };
  const Icon = TYPE_ICONS[entity.type];
  const shown = (lines ?? []).filter(Boolean) as string[];
  const typeLabel = entity.type === 'custom' && entity.kindLabel ? entity.kindLabel : meta.label;
  return (
    <div
      className={cn('lw-card relative min-w-[180px] max-w-[260px] rounded-lg border bg-ink-800 px-3 py-2 shadow-md', className)}
      style={{ borderColor: selected ? meta.color : '#323949', boxShadow: selected ? `0 0 0 1px ${meta.color}` : undefined }}
      data-testid={`node-${entity.type}`}
    >
      <NodeHandles color={meta.color} />
      <div className="flex items-center gap-2">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" draggable={false} />
        ) : (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
            style={{ background: `${meta.color}26`, color: meta.color }}
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: meta.color }}>
            {typeLabel}
          </div>
          <div className="truncate font-display text-sm font-semibold text-ink-100">{entity.name || 'Untitled'}</div>
        </div>
      </div>
      {entity.tagline ? <div className="mt-1 line-clamp-2 text-[11px] italic text-ink-300">{entity.tagline}</div> : null}
      {shown.length ? (
        <div className="mt-1 space-y-0.5 text-[11px] text-ink-300">
          {shown.map((l) => (
            <div key={l} className="truncate">
              {l}
            </div>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}
