'use client';
import { memo, useMemo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { Maximize2, Network } from 'lucide-react';
import { NodeHandles } from './NodeHandles';
import { layoutFamilyTree } from '@/lib/familyTree';
import { useCanvasStore, type AppNode } from '@/lib/store/canvasStore';
import { FAMILY_LINK_META, type FamilyTreeEntity } from '@/lib/schemas/entities';
import { useTypeColor } from '@/lib/hooks/useTheme';

const PREVIEW_W = 340;
const PREVIEW_MAX_H = 260;
const ROLE_ICON = { family: '', ally: '🤝 ', pet: '🐾 ' } as const;

/**
 * Genealogy node. It holds its own small board: members are auto-laid-out by
 * generation (with era labels and time-skip gaps) and drawn as a live preview.
 */
function FamilyTreeNode({ id, data, selected }: NodeProps<AppNode>) {
  const tree = data as FamilyTreeEntity;
  const open = useCanvasStore((s) => s.openFamilyBoard);
  const color = useTypeColor('familyTree');

  const L = useMemo(() => layoutFamilyTree(tree, { nodeWidth: 116, nodeHeight: 34, rankGap: 34, nodeGap: 14 }), [tree]);
  const gutter = L.rowEras.size || L.skipRows.length ? 84 : 0;
  const totalW = L.width + gutter;
  const scale = L.width ? Math.min(1, (PREVIEW_W - 16) / totalW, (PREVIEW_MAX_H - 16) / Math.max(1, L.height)) : 1;
  const familyCount = tree.members.filter((m) => m.role === 'family').length;
  const rowsUsed = new Set([...L.generations.entries()].filter(([mid]) => tree.members.find((m) => m.id === mid)?.role === 'family').map(([, g]) => g));

  return (
    <div
      className="lw-card relative w-[360px] rounded-xl border bg-ink-800 shadow-lg"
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
          <svg width={totalW * scale} height={L.height * scale} role="img" aria-label="Family tree preview">
            <g transform={`scale(${scale})`}>
              {[...L.rowEras.entries()].map(([row, era]) => (
                <text key={`era-${row}`} x={4} y={L.rowY(row) + L.nodeHeight / 2 + 4} fontSize={11} fill={color} fontStyle="italic">
                  {era.length > 13 ? `${era.slice(0, 12)}…` : era}
                </text>
              ))}
              {L.skipRows.map((s) => (
                <g key={`skip-${s.row}`}>
                  <line x1={0} x2={totalW} y1={L.rowY(s.row) + L.nodeHeight / 2} y2={L.rowY(s.row) + L.nodeHeight / 2} stroke={color} strokeOpacity={0.35} strokeDasharray="2 6" />
                  <text x={gutter + L.width / 2} y={L.rowY(s.row) + L.nodeHeight / 2 - 4} textAnchor="middle" fontSize={11} fill={color}>
                    ⋯ {s.label} ⋯
                  </text>
                </g>
              ))}
              <g transform={`translate(${gutter},0)`}>
                {tree.links.map((l) => {
                  const a = L.positions[l.from];
                  const b = L.positions[l.to];
                  if (!a || !b) return null;
                  const meta = FAMILY_LINK_META[l.kind];
                  if (l.kind === 'parent' || l.kind === 'descendant') {
                    const x1 = a.x + L.nodeWidth / 2;
                    const y1 = a.y + L.nodeHeight;
                    const x2 = b.x + L.nodeWidth / 2;
                    const y2 = b.y;
                    const my = l.kind === 'parent' ? (y1 + y2) / 2 : y1 + 10;
                    return (
                      <path
                        key={l.id}
                        d={`M${x1},${y1} V${my} H${x2} V${y2}`}
                        fill="none"
                        stroke={meta.color}
                        strokeOpacity={0.75}
                        strokeWidth={1.5}
                        strokeDasharray={l.kind === 'descendant' ? '5 4' : undefined}
                      />
                    );
                  }
                  const [left, right] = a.x < b.x ? [a, b] : [b, a];
                  return (
                    <line
                      key={l.id}
                      x1={left.x + L.nodeWidth}
                      y1={left.y + L.nodeHeight / 2}
                      x2={right.x}
                      y2={right.y + L.nodeHeight / 2}
                      stroke={meta.color}
                      strokeDasharray={l.kind === 'spouse' ? '4 3' : '1 4'}
                      strokeWidth={l.kind === 'spouse' ? 1.5 : 2}
                      strokeLinecap="round"
                    />
                  );
                })}
                {tree.members.map((m) => {
                  const p = L.positions[m.id];
                  const label = `${ROLE_ICON[m.role]}${m.name}`;
                  return (
                    <g key={m.id} transform={`translate(${p.x},${p.y})`}>
                      <rect
                        width={L.nodeWidth}
                        height={L.nodeHeight}
                        rx={6}
                        fill={m.role === 'family' ? '#181c25' : '#1d2420'}
                        stroke={m.role === 'family' ? '#4a5366' : FAMILY_LINK_META[m.role === 'pet' ? 'pet' : 'ally'].color}
                        strokeDasharray={m.role === 'family' ? undefined : '3 2'}
                      />
                      <text x={L.nodeWidth / 2} y={m.born || m.died ? 15 : 21} textAnchor="middle" fontSize={12} fill="#eef1f6">
                        {label.length > 17 ? `${label.slice(0, 16)}…` : label}
                      </text>
                      {m.born || m.died ? (
                        <text x={L.nodeWidth / 2} y={28} textAnchor="middle" fontSize={9} fill="#7a8499">
                          {m.born || '?'}–{m.died}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
        )}
      </div>
      <div className="px-3 py-1.5 text-[10px] text-ink-400">
        {familyCount} family member{familyCount === 1 ? '' : 's'} · {rowsUsed.size} generation{rowsUsed.size === 1 ? '' : 's'}
        {L.skipRows.length ? ' · time skip' : ''}
      </div>
    </div>
  );
}

export default memo(FamilyTreeNode);
