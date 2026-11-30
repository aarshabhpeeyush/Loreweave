'use client';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ENTITY_META, type Entity } from '@/lib/schemas/entities';
import { TYPE_ICONS } from '@/components/nodes/typeIcons';
import { NodeHandles } from '@/components/nodes/NodeHandles';
import { useAssetUrl } from '@/lib/hooks/useAssetUrl';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { cn } from '@/lib/utils';
import { useTypeColor } from '@/lib/hooks/useTheme';

interface EntityCardProps {
  entity: Entity;
  selected?: boolean;
  /** Extra line(s) shown under the title in both views. */
  meta?: ReactNode;
  /** Shown only in the collapsed view. */
  summary?: ReactNode;
  /** Shown only in the expanded view. */
  details?: ReactNode;
  badge?: ReactNode;
}

/**
 * Shared card shell for card-rendered entities: cover art, title, tagline,
 * tag chips and a collapse/expand toggle.
 */
export function EntityCard({ entity, selected, meta, summary, details, badge }: EntityCardProps) {
  const worldId = useCanvasStore((s) => s.worldId);
  const setExpanded = useCanvasStore((s) => s.setExpanded);
  const cover = useAssetUrl(worldId, entity.imageId);
  const metaInfo = { ...ENTITY_META[entity.type], color: useTypeColor(entity.type) };
  const Icon = TYPE_ICONS[entity.type];
  const expanded = entity.expanded;

  return (
    <div
      className={cn(
        'lw-card group relative rounded-xl border bg-ink-800 shadow-lg transition-[width,box-shadow]',
        expanded ? 'w-[320px]' : 'w-[230px]',
        selected ? 'shadow-[0_0_0_2px_var(--card-color)]' : 'border-ink-600',
      )}
      style={{ ['--card-color' as string]: metaInfo.color, borderColor: selected ? metaInfo.color : undefined }}
      data-testid={`card-${entity.type}`}
    >
      <NodeHandles color={metaInfo.color} />
      <div className="relative h-20 w-full overflow-hidden rounded-t-xl" style={{ background: `linear-gradient(135deg, ${metaInfo.color}55, #181c25 85%)` }}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <Icon className="absolute right-3 top-3 h-12 w-12 opacity-25" style={{ color: metaInfo.color }} />
        )}
        <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-ink-950/75 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: metaInfo.color }}>
          <Icon className="h-3 w-3" />
          {metaInfo.label}
        </div>
        {badge ? <div className="absolute bottom-2 right-2">{badge}</div> : null}
      </div>
      <div className="px-3 pb-2 pt-2">
        <div className="font-display text-[15px] font-semibold leading-tight text-ink-100">{entity.name || 'Untitled'}</div>
        {entity.tagline ? <div className="mt-0.5 line-clamp-2 text-xs italic text-ink-300">{entity.tagline}</div> : null}
        {meta ? <div className="mt-1 text-xs text-ink-300">{meta}</div> : null}
        {!expanded && summary ? <div className="mt-1.5 text-xs text-ink-300">{summary}</div> : null}
        {expanded && details ? <div className="mt-2 space-y-1.5 border-t border-ink-700 pt-2 text-xs text-ink-200">{details}</div> : null}
        {expanded && entity.customFields.length ? (
          <dl className="mt-2 space-y-1 border-t border-ink-700 pt-2 text-xs">
            {entity.customFields.map((f) => (
              <div key={f.id} className="flex gap-2">
                <dt className="shrink-0 font-semibold text-ink-400">{f.label || '—'}</dt>
                <dd className="text-ink-200">{f.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {entity.tags.length ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {entity.tags.slice(0, expanded ? 12 : 4).map((t) => (
              <span key={t} className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: `${metaInfo.color}22`, color: metaInfo.color }}>
                #{t}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      {/* Right-aligned so it never sits under the bottom connection handle. */}
      <div className="flex justify-end border-t border-ink-700">
        <button
          type="button"
          className="nodrag flex items-center gap-1 rounded-br-xl px-3 py-1 text-[10px] uppercase tracking-wide text-ink-400 hover:bg-ink-700 hover:text-ink-100"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(entity.id, !expanded);
          }}
          aria-label={expanded ? 'Collapse card' : 'Expand card'}
        >
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>
    </div>
  );
}

export function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  if (value === '' || value == null || (Array.isArray(value) && !value.length)) return null;
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{label}</div>
      <div className="whitespace-pre-wrap text-ink-200">{value}</div>
    </div>
  );
}

export function bodyExcerpt(html: string, max = 220) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
