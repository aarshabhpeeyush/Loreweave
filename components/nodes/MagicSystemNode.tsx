'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { EntityCard, DetailRow, bodyExcerpt } from '@/components/cards/EntityCard';
import type { AppNode } from '@/lib/store/canvasStore';
import type { MagicSystemEntity } from '@/lib/schemas/entities';

function MagicSystemNode({ data, selected }: NodeProps<AppNode>) {
  const m = data as MagicSystemEntity;
  return (
    <EntityCard
      entity={m}
      selected={selected}
      meta={m.source ? <>Source: {m.source}</> : null}
      summary={m.cost ? <span className="line-clamp-2 text-ink-400">Cost: {m.cost}</span> : null}
      details={
        <>
          <DetailRow label="Cost" value={m.cost} />
          <DetailRow label="Limits" value={m.limits} />
          <DetailRow label="Practitioners" value={m.practitioners.join(', ')} />
          <DetailRow label="Notes" value={bodyExcerpt(m.body)} />
        </>
      }
    />
  );
}

export default memo(MagicSystemNode);
