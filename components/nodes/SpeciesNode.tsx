'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { EntityCard, DetailRow, bodyExcerpt } from '@/components/cards/EntityCard';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import type { SpeciesEntity } from '@/lib/schemas/entities';

/** Creature / species card. Shows how many characters belong to it. */
function SpeciesNode({ id, data, selected }: NodeProps<AppNode>) {
  const sp = data as SpeciesEntity;
  const members = useCanvasStore((s) => s.nodes.filter((n) => n.data.type === 'character' && n.data.speciesId === id).length);
  return (
    <EntityCard
      entity={sp}
      selected={selected}
      badge={
        members ? (
          <span className="rounded-full bg-ink-950/80 px-2 py-0.5 text-[10px] font-semibold text-lime-300">
            {members} character{members === 1 ? '' : 's'}
          </span>
        ) : null
      }
      meta={[sp.classification, sp.habitat].filter(Boolean).join(' · ') || null}
      summary={sp.traits.length ? <span className="text-ink-400">{sp.traits.slice(0, 4).join(', ')}</span> : null}
      details={
        <>
          <DetailRow label="Habitat" value={sp.habitat} />
          <DetailRow label="Diet" value={sp.diet} />
          <DetailRow label="Lifespan" value={sp.lifespan} />
          <DetailRow label="Abilities" value={sp.abilities} />
          <DetailRow label="Traits" value={sp.traits.join(', ')} />
          <DetailRow label="Notes" value={bodyExcerpt(sp.body)} />
        </>
      }
    />
  );
}

export default memo(SpeciesNode);
