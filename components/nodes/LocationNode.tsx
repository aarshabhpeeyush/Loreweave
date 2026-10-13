'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { CompactNode } from './CompactNode';
import type { AppNode } from '@/lib/store/canvasStore';
import type { LocationEntity } from '@/lib/schemas/entities';

function LocationNode({ data, selected }: NodeProps<AppNode>) {
  const l = data as LocationEntity;
  return (
    <CompactNode
      entity={l}
      selected={selected}
      lines={[
        l.region && `Region: ${l.region}`,
        l.climate && `Climate: ${l.climate}`,
        l.governingFaction && `Ruled by ${l.governingFaction}`,
      ]}
    />
  );
}

export default memo(LocationNode);
