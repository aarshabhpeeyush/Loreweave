'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { EntityCard, DetailRow, bodyExcerpt } from '@/components/cards/EntityCard';
import type { AppNode } from '@/lib/store/canvasStore';
import type { EventEntity } from '@/lib/schemas/entities';

function EventNode({ data, selected }: NodeProps<AppNode>) {
  const e = data as EventEntity;
  return (
    <EntityCard
      entity={e}
      selected={selected}
      badge={
        e.date ? (
          <span className="rounded-full bg-ink-950/80 px-2 py-0.5 text-[10px] font-semibold text-orange-300">{e.date}</span>
        ) : null
      }
      summary={
        e.participants.length ? (
          <span className="text-ink-400">
            {e.participants.length} participant{e.participants.length === 1 ? '' : 's'}
          </span>
        ) : null
      }
      details={
        <>
          <DetailRow label="Date" value={e.date} />
          <DetailRow label="Participants" value={e.participants.join(', ')} />
          <DetailRow label="Consequences" value={e.consequences} />
          <DetailRow label="Notes" value={bodyExcerpt(e.body)} />
        </>
      }
    />
  );
}

export default memo(EventNode);
