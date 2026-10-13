'use client';
import { memo, useMemo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { Maximize2, Network } from 'lucide-react';
import { NodeHandles } from './NodeHandles';
import { layoutFamilyTree } from '@/lib/familyTree';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import { ENTITY_META, type FamilyTreeEntity } from '@/lib/schemas/entities';

const PREVIEW_W = 300;
const PREVIEW_MAX_H = 220;

/**
 * Genealogy node. It holds its own small board: members are auto-laid-out by
 * generation and drawn as a live preview; "Open board" edits the tree.
 */
function FamilyTreeNode({ id, data, selected }: NodeProps<AppNode>) {
  const tree = data as FamilyTreeEntity;
  const open = useCanvasStore((s) => s.openFamilyBoard);
  const color = ENTITY_META.familyTree.color;

  const layout = useMemo(
    () => layoutFamilyTree(tree, { nodeWidth: 110, nodeHeight: 34, rankGap: 34, nodeGap: 14 }),
    [tree],
  );
  const scale = layout.width
    ? Math.min(1, (PREVIEW_W - 16) / layout.width, (PREVIEW_MAX_H - 16) / Math.max(1, layout.height))
    : 1;
  const generations = layout.generations.size ? Math.max(...layout.generations.values()) + 1 : 0;

  return (
    <div
      className="relative w-[320px] rounded-xl border bg-ink-800 shadow-lg"
      style={{ borderColor: selected ? color : '#323949', boxShadow: selected ? `0 0 0 1px ${color}` : undefined }}
      data-testid="node-familyTree"
    >
      <NodeHandles color={color} />
      <div className="flex items-center gap-2 border-b border-ink-700 px-3 py-2">
        <Network className="h-4 w-4" style={{ color }} />
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color }}>
            Family Tree{tree.house ? ` · ${tree.house}` : ''}
          </div>
          <div className="truncate font-display text-sm font-semibold text-ink-100">{tree.name || 'Untitled'}</div>
        </div>
        <button
          type="button"
          className="nodrag rounded-md border border-ink-600 px-2 py-1 text-[11px] text-ink-200 hover:bg-ink-700"
          onClick={(e) => {
            e.stopPropagation();
            open(id);
          }}
        >
          <Maximize2 className="mr-1 inline h-3 w-3" />
          Open board
        </button>
      </div>
      <div
        className="nodrag nowheel flex cursor-pointer items-center justify-center bg-ink-900/60 p-2"
        style={{ minHeight: 90 }}
        onDoubleClick={() => open(id)}
        title="Double-click to open the family board"
      >
        {tree.members.length === 0 ? (
          <div className="py-6 text-center text-xs text-ink-400">No members yet — open the board to add people.</div>
        ) : (
          <svg width={layout.width * scale} height={layout.height * scale} role="img" aria-label="Family tree preview">
            <g transform={`scale(${scale})`}>
              {tree.links.map((l) => {
                const a = layout.positions[l.from];
                const b = layout.positions[l.to];
                if (!a || !b) return null;
                if (l.kind === 'spouse') {
                  const [left, right] = a.x < b.x ? [a, b] : [b, a];
                  return (
                    <line
                      key={l.id}
                      x1={left.x + layout.nodeWidth}
                      y1={left.y + layout.nodeHeight / 2}
                      x2={right.x}
                      y2={right.y + layout.nodeHeight / 2}
                      stroke="#e07cc0"
                      strokeDasharray="4 3"
                      strokeWidth={1.5}
                    />
                  );
                }
                const x1 = a.x + layout.nodeWidth / 2;
                const y1 = a.y + layout.nodeHeight;
                const x2 = b.x + layout.nodeWidth / 2;
                const y2 = b.y;
                const my = (y1 + y2) / 2;
                return (
                  <path key={l.id} d={`M${x1},${y1} V${my} H${x2} V${y2}`} fill="none" stroke={color} strokeOpacity={0.7} strokeWidth={1.5} />
                );
              })}
              {tree.members.map((m) => {
                const p = layout.positions[m.id];
                return (
                  <g key={m.id} transform={`translate(${p.x},${p.y})`}>
                    <rect width={layout.nodeWidth} height={layout.nodeHeight} rx={6} fill="#181c25" stroke="#4a5366" />
                    <text x={layout.nodeWidth / 2} y={m.born || m.died ? 15 : 21} textAnchor="middle" fontSize={12} fill="#eef1f6">
                      {m.name.length > 16 ? `${m.name.slice(0, 15)}…` : m.name}
                    </text>
                    {m.born || m.died ? (
                      <text x={layout.nodeWidth / 2} y={28} textAnchor="middle" fontSize={9} fill="#7a8499">
                        {m.born || '?'}–{m.died}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>
      <div className="px-3 py-1.5 text-[10px] text-ink-400">
        {tree.members.length} member{tree.members.length === 1 ? '' : 's'} · {generations} generation{generations === 1 ? '' : 's'}
      </div>
    </div>
  );
}

export default memo(FamilyTreeNode);
