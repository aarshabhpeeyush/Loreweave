'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { EntityCard, DetailRow, bodyExcerpt } from '@/components/cards/EntityCard';
import type { AppNode } from '@/lib/store/canvasStore';
import type { CharacterEntity } from '@/lib/schemas/entities';

const STATUS_COLOR: Record<CharacterEntity['status'], string> = {
  alive: '#4fb286',
  dead: '#e05b5b',
  missing: '#e0a050',
  unknown: '#7a8499',
};

function CharacterNode({ data, selected }: NodeProps<AppNode>) {
  const c = data as CharacterEntity;
  return (
    <EntityCard
      entity={c}
      selected={selected}
      badge={
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize"
          style={{ background: `${STATUS_COLOR[c.status]}33`, color: STATUS_COLOR[c.status] }}
        >
          {c.status}
        </span>
      }
      meta={c.role || c.species ? [c.role, c.species].filter(Boolean).join(' · ') : null}
      summary={c.affiliations.length ? <span className="text-ink-400">{c.affiliations.slice(0, 3).join(', ')}</span> : null}
      details={
        <>
          <DetailRow label="Species" value={c.species} />
          <DetailRow label="Affiliations" value={c.affiliations.join(', ')} />
          <DetailRow label="Notes" value={bodyExcerpt(c.body)} />
        </>
      }
    />
  );
}

export default memo(CharacterNode);
