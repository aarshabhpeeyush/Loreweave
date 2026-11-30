'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { CompactNode } from './CompactNode';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import { locationAncestors, type LocationEntity } from '@/lib/schemas/entities';
import { useTypeColor } from '@/lib/hooks/useTheme';

function LocationNode({ id, data, selected }: NodeProps<AppNode>) {
  const l = data as LocationEntity;
  const color = useTypeColor('location');
  const path = useCanvasStore((s) =>
    locationAncestors(
      s.nodes.map((n) => n.data),
      id,
    )
      .map((e) => e.name)
      .join(' › '),
  );
  const children = useCanvasStore((s) =>
    s.nodes
      .filter((n) => n.data.type === 'location' && n.data.parentId === id)
      .map((n) => n.data.name)
      .join('\u0000'),
  );
  const childList = children ? children.split('\u0000') : [];

  return (
    <CompactNode
      entity={l}
      selected={selected}
      lines={[
        l.kind && path ? `${l.kind} in ${path}` : l.kind || (path && `in ${path}`),
        l.region && `Region: ${l.region}`,
        l.climate && `Climate: ${l.climate}`,
        l.governingFaction && `Ruled by ${l.governingFaction}`,
      ]}
    >
      {childList.length ? (
        <div className="mt-1.5 flex flex-wrap gap-1" data-testid="sub-locations">
          {childList.slice(0, 8).map((c, i) => (
            <span key={`${c}-${i}`} className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: `${color}22`, color }}>
              {c}
            </span>
          ))}
          {childList.length > 8 ? <span className="text-[10px] text-ink-400">+{childList.length - 8}</span> : null}
        </div>
      ) : null}
    </CompactNode>
  );
}

export default memo(LocationNode);
