'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { EntityCard, DetailRow, bodyExcerpt } from '@/components/cards/EntityCard';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import type { CharacterEntity } from '@/lib/schemas/entities';

const STATUS_COLOR: Record<CharacterEntity['status'], string> = {
  alive: '#4fb286',
  dead: '#e05b5b',
  missing: '#e0a050',
  unknown: '#7a8499',
};

function CharacterNode({ data, selected }: NodeProps<AppNode>) {
  const c = data as CharacterEntity;
  const linkedSpecies = useCanvasStore((s) => (c.speciesId ? s.nodes.find((n) => n.id === c.speciesId)?.data.name : undefined));
  const species = linkedSpecies ?? c.species;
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
      meta={c.role || species ? [c.role, species].filter(Boolean).join(' · ') : null}
      summary={c.affiliations.length ? <span className="text-ink-400">{c.affiliations.slice(0, 3).join(', ')}</span> : null}
      details={
        <>
          <DetailRow label="Species" value={species} />
          <DetailRow label="Affiliations" value={c.affiliations.join(', ')} />
          <DetailRow label="Notes" value={bodyExcerpt(c.body)} />
        </>
      }
    />
  );
}

export default memo(CharacterNode);
