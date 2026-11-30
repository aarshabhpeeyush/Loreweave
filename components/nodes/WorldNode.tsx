'use client';
import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { Globe2 } from 'lucide-react';
import { NodeHandles } from './NodeHandles';
import { useAssetUrl } from '@/lib/hooks/useAssetUrl';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import type { WorldEntity } from '@/lib/schemas/entities';
import { useTypeColor } from '@/lib/hooks/useTheme';

/** Root world container: a large, prominent node that anchors the board. */
function WorldNode({ data, selected }: NodeProps<AppNode>) {
  const w = data as WorldEntity;
  const worldId = useCanvasStore((s) => s.worldId);
  const img = useAssetUrl(worldId, w.imageId);
  const color = useTypeColor('world');
  return (
    <div
      className="lw-card relative w-[300px] rounded-2xl border-2 bg-ink-900 shadow-xl"
      style={{ borderColor: selected ? color : `${color}88` }}
      data-testid="node-world"
    >
      <NodeHandles color={color} />
      <div className="relative h-24 overflow-hidden rounded-t-2xl" style={{ background: `radial-gradient(circle at 30% 20%, ${color}66, #11141b 70%)` }}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" className="h-full w-full object-cover opacity-80" draggable={false} />
        ) : (
          <Globe2 className="absolute right-4 top-4 h-14 w-14 opacity-30" style={{ color }} />
        )}
      </div>
      <div className="px-4 py-3">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color }}>
          World
        </div>
        <div className="font-display text-xl font-semibold text-ink-100">{w.name || 'Untitled'}</div>
        {w.tagline ? <div className="text-xs italic text-ink-300">{w.tagline}</div> : null}
        {w.genre || w.era ? (
          <div className="mt-1 text-xs text-ink-400">{[w.genre, w.era].filter(Boolean).join(' · ')}</div>
        ) : null}
        {w.summary ? <p className="mt-2 line-clamp-4 text-xs text-ink-300">{w.summary}</p> : null}
      </div>
    </div>
  );
}

export default memo(WorldNode);
