'use client';
import { memo, useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, getSmoothStepPath, getStraightPath, type EdgeProps } from '@xyflow/react';
import { RELATION_META, relationDisplayLabel } from '@/lib/schemas/entities';
import { useCanvasStore, type AppEdge } from '@/lib/store/canvasStore';

/** Labelled, typed relationship edge. Double-click the label to rename it inline. */
function RelationEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected }: EdgeProps<AppEdge>) {
  const updateEdge = useCanvasStore((s) => s.updateEdge);
  const edgeStyle = useCanvasStore((s) => s.theme.edgeStyle);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const rel = data ?? { relationType: 'related' as const, label: '' };
  const color = RELATION_META[rel.relationType].color;
  const geo = { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition };
  const [path, labelX, labelY] =
    edgeStyle === 'straight' ? getStraightPath(geo) : edgeStyle === 'step' ? getSmoothStepPath({ ...geo, borderRadius: 12 }) : getBezierPath(geo);
  const markerId = `arrow-${id}`;

  return (
    <>
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={color} />
        </marker>
      </defs>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={'symmetric' in RELATION_META[rel.relationType] && RELATION_META[rel.relationType].symmetric ? undefined : `url(#${markerId})`}
        style={{ stroke: color, strokeWidth: selected ? 3 : 1.75, opacity: selected ? 1 : 0.85 }}
        interactionWidth={24}
      />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan absolute rounded-full border px-2 py-0.5 text-[11px] font-medium shadow"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
            background: '#11141b',
            borderColor: selected ? color : `${color}66`,
            color,
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            setDraft(rel.label || relationDisplayLabel(rel));
            setEditing(true);
          }}
          data-testid="edge-label"
        >
          {editing ? (
            <input
              autoFocus
              className="w-28 bg-transparent text-[11px] text-ink-100 outline-none"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                setEditing(false);
                updateEdge(id, { label: draft === RELATION_META[rel.relationType].label ? '' : draft });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') setEditing(false);
              }}
            />
          ) : (
            relationDisplayLabel(rel)
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(RelationEdge);
