'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { CompactNode } from './CompactNode';
import type { AppNode } from '@/lib/store/canvasStore';

/** Faction, Item and Custom entities. */
function GenericNode({ data, selected }: NodeProps<AppNode>) {
  const lines: (string | false)[] = [];
  if (data.type === 'faction') {
    lines.push(!!data.leader && `Leader: ${data.leader}`, !!data.headquarters && `HQ: ${data.headquarters}`);
  }
  if (data.type === 'item') {
    lines.push(!!data.rarity && `Rarity: ${data.rarity}`, !!data.owner && `Owner: ${data.owner}`);
  }
  return <CompactNode entity={data} selected={selected} lines={lines} />;
}

export default memo(GenericNode);
