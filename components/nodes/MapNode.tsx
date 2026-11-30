'use client';
import { memo, useMemo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { Map as MapIcon, PencilRuler } from 'lucide-react';
import { NodeHandles } from './NodeHandles';
import { MapView } from '@/components/map/MapView';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import { useTypeColor } from '@/lib/hooks/useTheme';
import type { MapEntity } from '@/lib/schemas/entities';

/** A hand-drawn map. The preview is live; "Edit map" opens the map maker. */
function MapNode({ id, data, selected }: NodeProps<AppNode>) {
  const map = data as MapEntity;
  const open = useCanvasStore((s) => s.openMapEditor);
  const nodes = useCanvasStore((s) => s.nodes);
  const names = useMemo(() => new Map(nodes.map((n) => [n.id, n.data.name])), [nodes]);
  const color = useTypeColor('map');

  return (
    <div
      className="lw-card relative w-[360px] rounded-xl border bg-ink-800 shadow-lg"
      style={{ borderColor: selected ? color : '#323949', boxShadow: selected ? `0 0 0 1px ${color}` : undefined }}
      data-testid="node-map"
    >
      <NodeHandles color={color} />
      <div className="flex items-center gap-2 px-3 py-2">
        <MapIcon className="h-4 w-4" style={{ color }} />
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color }}>
            Map
          </div>
          <div className="truncate font-display text-sm font-semibold text-ink-100">{map.name || 'Untitled map'}</div>
        </div>
        <button
          type="button"
          className="nodrag rounded-md border border-ink-600 px-2 py-1 text-[11px] text-ink-200 hover:bg-ink-700"
          onClick={(e) => {
            e.stopPropagation();
            open(id);
          }}
        >
          <PencilRuler className="mr-1 inline h-3 w-3" />
          Edit map
        </button>
      </div>
      <div className="nodrag cursor-pointer overflow-hidden rounded-b-xl" onDoubleClick={() => open(id)} title="Double-click to edit the map">
        <MapView paper={map.paper} elements={map.elements} entityName={(eid) => names.get(eid)} className="block h-auto w-full" />
        {map.elements.length === 0 ? (
          <div className="pointer-events-none -mt-24 mb-10 text-center text-xs text-white/80 drop-shadow">Empty map — open the map maker to draw</div>
        ) : null}
      </div>
    </div>
  );
}

export default memo(MapNode);
