'use client';
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  SelectionMode,
  useReactFlow,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react';
import { ENTITY_META, EntityTypeSchema } from '@/lib/schemas/entities';
import { useCanvasStore, type AppEdge, type AppNode } from '@/lib/store/canvasStore';
import CharacterNode from '@/components/nodes/CharacterNode';
import MagicSystemNode from '@/components/nodes/MagicSystemNode';
import EventNode from '@/components/nodes/EventNode';
import LocationNode from '@/components/nodes/LocationNode';
import WorldNode from '@/components/nodes/WorldNode';
import FamilyTreeNode from '@/components/nodes/FamilyTreeNode';
import GenericNode from '@/components/nodes/GenericNode';
import RelationEdge from './RelationEdge';
import { log } from '@/lib/logger';

export const DND_TYPE = 'application/x-loreweave-type';
export const DND_ENTITY = 'application/x-loreweave-entity';

const nodeTypes: NodeTypes = {
  world: WorldNode,
  location: LocationNode,
  character: CharacterNode,
  magicSystem: MagicSystemNode,
  event: EventNode,
  familyTree: FamilyTreeNode,
  faction: GenericNode,
  item: GenericNode,
  custom: GenericNode,
};
const edgeTypes: EdgeTypes = { relation: RelationEdge };

/**
 * React Flow canvas: pan, zoom, snap grid, multi-select (shift-drag box,
 * ctrl/cmd-click), handle-to-handle edge drawing and sidebar drag-and-drop.
 */
export function Board() {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const onNodesChange = useCanvasStore((s) => s.onNodesChange);
  const onEdgesChange = useCanvasStore((s) => s.onEdgesChange);
  const connect = useCanvasStore((s) => s.connect);
  const addEntity = useCanvasStore((s) => s.addEntity);
  const moveNode = useCanvasStore((s) => s.moveNode);
  const setViewport = useCanvasStore((s) => s.setViewport);
  const snapToGrid = useCanvasStore((s) => s.snapToGrid);
  const initialViewport = useRef(useCanvasStore.getState().viewport);
  const { screenToFlowPosition } = useReactFlow();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const onConnect = useCallback(
    (c: Connection) => {
      const r = connect(c);
      if (!r.ok) setToast(`Can't connect: ${r.reason}.`);
    },
    [connect],
  );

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

  return (
    <div className="relative h-full w-full" onDragOver={onDragOver} onDrop={onDrop} data-testid="board">
      <ReactFlow<AppNode, AppEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        isValidConnection={(c) => c.source !== c.target}
        onMoveEnd={(_, vp) => setViewport(vp)}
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
      >
        <Background variant={BackgroundVariant.Dots} gap={16} size={1.2} color="#2a3040" />
        <Controls position="bottom-left" />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          nodeColor={(n) => ENTITY_META[(n as AppNode).data.type]?.color ?? '#7a8499'}
          maskColor="rgba(11,13,18,0.7)"
          style={{ background: '#11141b' }}
        />
      </ReactFlow>
      {nodes.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="max-w-sm rounded-xl border border-dashed border-ink-600 bg-ink-900/70 p-6 text-center text-sm text-ink-300">
            <div className="mb-1 font-display text-lg text-ink-100">An empty world</div>
            Drag a node type from the sidebar onto the canvas (or tap it) to begin. Connect entities by dragging from one
            node&apos;s handle to another.
          </div>
        </div>
      ) : null}
      {toast ? (
        <div role="status" className="absolute left-1/2 top-3 -translate-x-1/2 rounded-md border border-amber-500/40 bg-ink-900 px-3 py-1.5 text-xs text-amber-200 shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
