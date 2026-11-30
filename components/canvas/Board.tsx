'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  SelectionMode,
  getStraightPath,
  useReactFlow,
  type Connection,
  type EdgeProps,
  type EdgeTypes,
  type FinalConnectionState,
  type NodeTypes,
} from '@xyflow/react';
import { EntityTypeSchema, type RelationOption } from '@/lib/schemas/entities';
import { useCanvasStore, type AppEdge, type AppNode } from '@/lib/store/canvasStore';
import CharacterNode from '@/components/nodes/CharacterNode';
import SpeciesNode from '@/components/nodes/SpeciesNode';
import MagicSystemNode from '@/components/nodes/MagicSystemNode';
import EventNode from '@/components/nodes/EventNode';
import LocationNode from '@/components/nodes/LocationNode';
import WorldNode from '@/components/nodes/WorldNode';
import FamilyTreeNode from '@/components/nodes/FamilyTreeNode';
import MapNode from '@/components/nodes/MapNode';
import GenericNode from '@/components/nodes/GenericNode';
import RelationEdge from './RelationEdge';
import { RelationPicker } from './RelationPicker';
import { useAssetUrl } from '@/lib/hooks/useAssetUrl';
import { backdropCss, typeColor } from '@/lib/theme';
import { log } from '@/lib/logger';

export const DND_TYPE = 'application/x-loreweave-type';
export const DND_ENTITY = 'application/x-loreweave-entity';

/** Faint dashed line from a sub-location to the place that contains it (derived from `parentId`). */
function ContainEdge({ sourceX, sourceY, targetX, targetY }: EdgeProps) {
  const [path] = getStraightPath({ sourceX, sourceY, targetX, targetY });
  return <BaseEdge path={path} style={{ stroke: 'rgb(var(--accent-rgb) / 0.35)', strokeWidth: 1.5, strokeDasharray: '3 6' }} />;
}

const nodeTypes: NodeTypes = {
  world: WorldNode,
  location: LocationNode,
  character: CharacterNode,
  species: SpeciesNode,
  magicSystem: MagicSystemNode,
  event: EventNode,
  familyTree: FamilyTreeNode,
  faction: GenericNode,
  item: GenericNode,
  food: GenericNode,
  map: MapNode,
  custom: GenericNode,
};
const edgeTypes: EdgeTypes = { relation: RelationEdge, contain: ContainEdge };

const PATTERN_VARIANT = {
  dots: BackgroundVariant.Dots,
  lines: BackgroundVariant.Lines,
  cross: BackgroundVariant.Cross,
} as const;

interface Pending {
  source: string;
  target: string;
  sourceHandle: string | null;
  targetHandle: string | null;
  x: number;
  y: number;
}

/**
 * React Flow canvas: pan, zoom, snap grid, multi-select (shift-drag box,
 * ctrl/cmd-click), edge drawing (drop on a handle *or* anywhere on a node),
 * a relationship picker, sidebar drag-and-drop and the board theme.
 */
export function Board() {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const theme = useCanvasStore((s) => s.theme);
  const worldId = useCanvasStore((s) => s.worldId);
  const onNodesChange = useCanvasStore((s) => s.onNodesChange);
  const onEdgesChange = useCanvasStore((s) => s.onEdgesChange);
  const connect = useCanvasStore((s) => s.connect);
  const addEntity = useCanvasStore((s) => s.addEntity);
  const moveNode = useCanvasStore((s) => s.moveNode);
  const setViewport = useCanvasStore((s) => s.setViewport);
  const snapToGrid = useCanvasStore((s) => s.snapToGrid);
  const initialViewport = useRef(useCanvasStore.getState().viewport);
  const wrapRef = useRef<HTMLDivElement>(null);
  const connectedThisGesture = useRef(false);
  const { screenToFlowPosition } = useReactFlow();
  const [toast, setToast] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const backdropImage = useAssetUrl(worldId, theme.backdrop === 'image' ? theme.backdropImageId : null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Sub-locations draw a faint line to their parent place.
  const allEdges = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.id));
    const contain = nodes
      .filter((n) => n.data.type === 'location' && n.data.parentId && ids.has(n.data.parentId))
      .map((n) => ({
        id: `contain-${n.id}`,
        source: n.id,
        target: (n.data as { parentId: string }).parentId,
        sourceHandle: 'top',
        targetHandle: 'bottom',
        type: 'contain',
        selectable: false,
        focusable: false,
        deletable: false,
      }));
    return [...edges, ...contain] as AppEdge[];
  }, [nodes, edges]);

  const openPicker = useCallback((c: Pending) => {
    setPending(c);
  }, []);

  const pickerPos = (clientX: number, clientY: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return { x: 20, y: 20 };
    return {
      x: Math.max(8, Math.min(clientX - r.left - 140, r.width - 296)),
      y: Math.max(8, Math.min(clientY - r.top + 12, r.height - 380)),
    };
  };

  const lastPointer = useRef({ x: 0, y: 0 });

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.source || !c.target || c.source === c.target) return;
      connectedThisGesture.current = true;
      openPicker({ source: c.source, target: c.target, sourceHandle: c.sourceHandle ?? null, targetHandle: c.targetHandle ?? null, ...pickerPos(lastPointer.current.x, lastPointer.current.y) });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openPicker],
  );

  // Dropping a line anywhere on a node's body (not just a handle) also connects.
  const onConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const pt = 'changedTouches' in event ? event.changedTouches[0] : event;
      lastPointer.current = { x: pt.clientX, y: pt.clientY };
      if (connectedThisGesture.current) {
        connectedThisGesture.current = false;
        // onConnect may have fired before we knew the pointer position; reposition.
        setPending((p) => (p ? { ...p, ...pickerPos(pt.clientX, pt.clientY) } : p));
        return;
      }
      const fromId = state.fromNode?.id;
      const el = document.elementFromPoint(pt.clientX, pt.clientY)?.closest('.react-flow__node');
      const toId = state.toNode?.id ?? el?.getAttribute('data-id') ?? null;
      if (!fromId || !toId || fromId === toId) return;
      openPicker({ source: fromId, target: toId, sourceHandle: state.fromHandle?.id ?? null, targetHandle: null, ...pickerPos(pt.clientX, pt.clientY) });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openPicker],
  );

  const pick = (opt: RelationOption, label: string) => {
    if (!pending) return;
    const conn: Connection = opt.reversed
      ? { source: pending.target, target: pending.source, sourceHandle: pending.targetHandle, targetHandle: pending.sourceHandle }
      : { source: pending.source, target: pending.target, sourceHandle: pending.sourceHandle, targetHandle: pending.targetHandle };
    const r = connect(conn, { relationType: opt.type, label });
    if (!r.ok) setToast(`Can't connect: ${r.reason}.`);
    setPending(null);
  };

  const onDragOver = useCallback((e: DragEvent) => {
    if (e.dataTransfer.types.includes(DND_TYPE) || e.dataTransfer.types.includes(DND_ENTITY)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = e.dataTransfer.types.includes(DND_ENTITY) ? 'move' : 'copy';
    }
  }, []);

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const type = EntityTypeSchema.safeParse(e.dataTransfer.getData(DND_TYPE));
      if (type.success) {
        addEntity(type.data, { x: position.x - 100, y: position.y - 40 }, 'sidebar');
        return;
      }
      const entityId = e.dataTransfer.getData(DND_ENTITY);
      if (entityId) {
        moveNode(entityId, { x: position.x - 100, y: position.y - 40 });
        log.action('relocate entity from sidebar');
      }
    },
    [addEntity, moveNode, screenToFlowPosition],
  );

  const srcEntity = pending ? nodes.find((n) => n.id === pending.source)?.data : undefined;
  const tgtEntity = pending ? nodes.find((n) => n.id === pending.target)?.data : undefined;

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full overflow-hidden"
      onDragOver={onDragOver}
      onDrop={onDrop}
      onPointerMove={(e) => (lastPointer.current = { x: e.clientX, y: e.clientY })}
      data-testid="board"
      style={{ background: backdropCss(theme) }}
    >
      {backdropImage ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={backdropImage} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0" style={{ background: `rgba(5,6,10,${theme.backdropDim})` }} />
        </>
      ) : null}
      <ReactFlow<AppNode, AppEdge>
        nodes={nodes}
        edges={allEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={(changes) => onEdgesChange(changes.filter((c) => !('id' in c && String(c.id).startsWith('contain-'))))}
        onConnect={onConnect}
        onConnectStart={() => {
          connectedThisGesture.current = false;
          setPending(null);
        }}
        onConnectEnd={onConnectEnd}
        connectionRadius={48}
        isValidConnection={(c) => c.source !== c.target}
        onMoveEnd={(_, vp) => setViewport(vp)}
        onPaneClick={() => setPending(null)}
        connectionMode={ConnectionMode.Loose}
        defaultEdgeOptions={{ type: 'relation' }}
        snapToGrid={snapToGrid}
        snapGrid={[16, 16]}
        deleteKeyCode={null}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Meta', 'Control']}
        selectionMode={SelectionMode.Partial}
        defaultViewport={initialViewport.current ?? undefined}
        fitView={!initialViewport.current}
        fitViewOptions={{ padding: 0.3, maxZoom: 1 }}
        minZoom={0.1}
        maxZoom={2.5}
        proOptions={{ hideAttribution: true }}
        colorMode="dark"
        style={{ background: 'transparent' }}
      >
        {theme.pattern !== 'none' ? (
          <Background
            variant={PATTERN_VARIANT[theme.pattern]}
            gap={theme.pattern === 'dots' ? 16 : 32}
            size={theme.pattern === 'cross' ? 6 : 1.2}
            color={theme.patternColor}
            bgColor="transparent"
          />
        ) : null}
        <Controls position="bottom-left" />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          nodeColor={(n) => typeColor(theme, (n as AppNode).data.type)}
          maskColor="rgba(11,13,18,0.7)"
          style={{ background: '#11141b' }}
        />
      </ReactFlow>
      {pending && srcEntity && tgtEntity ? (
        <RelationPicker source={srcEntity} target={tgtEntity} position={{ x: pending.x, y: pending.y }} onPick={pick} onCancel={() => setPending(null)} />
      ) : null}
      {nodes.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="max-w-sm rounded-xl border border-dashed border-ink-600 bg-ink-900/70 p-6 text-center text-sm text-ink-300">
            <div className="mb-1 font-display text-lg text-ink-100">An empty world</div>
            Drag a node type from the sidebar onto the canvas (or tap it) to begin. Connect entities by dragging from the edge
            of one node and dropping anywhere on another.
          </div>
        </div>
      ) : null}
      {toast ? (
        <div role="status" className="absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded-md border border-amber-500/40 bg-ink-900 px-3 py-1.5 text-xs text-amber-200 shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
