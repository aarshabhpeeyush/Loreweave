'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { CompactNode } from './CompactNode';
import type { AppNode } from '@/lib/store/canvasStore';

/** Faction, Item, Food and Custom entities. */
function GenericNode({ data, selected }: NodeProps<AppNode>) {
  const lines: (string | false)[] = [];
  if (data.type === 'faction') {
    lines.push(!!data.leader && `Leader: ${data.leader}`, !!data.headquarters && `HQ: ${data.headquarters}`);
  }
  if (data.type === 'item') {
    lines.push(!!data.rarity && `Rarity: ${data.rarity}`, !!data.owner && `Owner: ${data.owner}`);
  }
  if (data.type === 'food') {
    lines.push(
      !!data.cuisine && `From ${data.cuisine}`,
      !!data.taste && `Taste: ${data.taste}`,
      data.ingredients.length > 0 && `Made with ${data.ingredients.slice(0, 4).join(', ')}`,
    );
  }
  return <CompactNode entity={data} selected={selected} lines={lines} />;
}

export default memo(GenericNode);
