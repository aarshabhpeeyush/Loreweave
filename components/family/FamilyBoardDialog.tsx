'use client';
import { memo, useMemo, useState } from 'react';
import {
  Background,
  ConnectionMode,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { Baby, Heart, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { FAMILY_ERROR_TEXT, layoutFamilyTree } from '@/lib/familyTree';
import type { FamilyMember, FamilyTreeEntity } from '@/lib/schemas/entities';

type MemberNode = Node<{ member: FamilyMember; generation: number }, 'member'>;

const MemberCard = memo(function MemberCard({ data, selected }: NodeProps<MemberNode>) {
  const m = data.member;
  return (
    <div
      className="w-[160px] rounded-lg border bg-ink-800 px-3 py-2 text-center shadow"
      style={{ borderColor: selected ? '#e0c050' : '#323949' }}
      data-testid="family-member"
    >
      <Handle id="top" type="source" position={Position.Top} style={{ background: '#e0c050' }} />
      <Handle id="left" type="source" position={Position.Left} style={{ background: '#e07cc0' }} />
      <Handle id="right" type="source" position={Position.Right} style={{ background: '#e07cc0' }} />
      <Handle id="bottom" type="source" position={Position.Bottom} style={{ background: '#e0c050' }} />
      <div className="truncate font-display text-sm font-semibold text-ink-100">{m.name || 'Unnamed'}</div>
      <div className="text-[10px] text-ink-400">
        {m.born || m.died ? `${m.born || '?'} – ${m.died}` : `Generation ${data.generation + 1}`}
      </div>
    </div>
  );
});

const nodeTypes = { member: MemberCard };

function Board({ tree }: { tree: FamilyTreeEntity }) {
  const s = useCanvasStore();
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const layout = useMemo(() => layoutFamilyTree(tree, { nodeWidth: 160, nodeHeight: 48, rankGap: 80, nodeGap: 40 }), [tree]);
  const nodes: MemberNode[] = tree.members.map((m) => ({
    id: m.id,
    type: 'member',
    position: layout.positions[m.id],
    data: { member: m, generation: layout.generations.get(m.id) ?? 0 },
    selected: m.id === selectedMember,
    draggable: false,
  }));
  const edges: Edge[] = tree.links.map((l) =>
    l.kind === 'spouse'
      ? {
          id: l.id,
          source: l.from,
          target: l.to,
          sourceHandle: layout.positions[l.from].x < layout.positions[l.to].x ? 'right' : 'left',
          targetHandle: layout.positions[l.from].x < layout.positions[l.to].x ? 'left' : 'right',
          type: 'straight',
          style: { stroke: '#e07cc0', strokeDasharray: '6 4', strokeWidth: 2 },
          selected: l.id === selectedLink,
        }
      : {
          id: l.id,
          source: l.from,
          target: l.to,
          sourceHandle: 'bottom',
          targetHandle: 'top',
          type: 'smoothstep',
          style: { stroke: '#e0c050', strokeWidth: 2 },
          selected: l.id === selectedLink,
        },
  );

  const tryLink = (kind: 'parent' | 'spouse', from: string, to: string) => {
    const r = s.familyAddLink(tree.id, { kind, from, to });
    setError(r.ok ? null : FAMILY_ERROR_TEXT[r.reason]);
    return r.ok;
  };

  const onConnect = (c: Connection) => {
    if (!c.source || !c.target) return;
    const spouse = ['left', 'right'].includes(c.sourceHandle ?? '') || ['left', 'right'].includes(c.targetHandle ?? '');
    if (spouse) {
      tryLink('spouse', c.source, c.target);
      return;
    }
    // Dragging from the bottom handle means "source is the parent"; from the top means "source is the child".
    if (c.sourceHandle === 'top') tryLink('parent', c.target, c.source);
    else tryLink('parent', c.source, c.target);
  };

  const addRelative = (relation: 'child' | 'parent' | 'spouse' | 'none') => {
    const id = s.familyAddMember(tree.id, { name: relation === 'none' ? 'New person' : `New ${relation}` });
    if (!id) return;
    if (selectedMember && relation !== 'none') {
      // the store has been updated synchronously; re-read the tree for validation
      if (relation === 'child') tryLink('parent', selectedMember, id);
      if (relation === 'parent') tryLink('parent', id, selectedMember);
      if (relation === 'spouse') tryLink('spouse', selectedMember, id);
    }
    setSelectedMember(id);
    setSelectedLink(null);
  };

  const member = tree.members.find((m) => m.id === selectedMember) ?? null;
  const link = tree.links.find((l) => l.id === selectedLink) ?? null;
  const characters = s.nodes.filter((n) => n.data.type === 'character');
  const names = new Map(tree.members.map((m) => [m.id, m.name]));

  return (
    <div className="flex h-[70vh] flex-col gap-3 md:flex-row">
      <div className="relative min-h-[300px] flex-1 overflow-hidden rounded-lg border border-ink-700 bg-ink-950">
        <ReactFlow<MemberNode>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Loose}
          onConnect={onConnect}
          onNodeClick={(_, n) => {
            setSelectedMember(n.id);
            setSelectedLink(null);
          }}
          onEdgeClick={(_, e) => {
            setSelectedLink(e.id);
            setSelectedMember(null);
          }}
          onPaneClick={() => {
            setSelectedMember(null);
            setSelectedLink(null);
          }}
          nodesDraggable={false}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{ padding: 0.25, maxZoom: 1.2 }}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} color="#232835" />
          <Controls showInteractive={false} />
        </ReactFlow>
        {error ? (
          <div role="alert" className="absolute left-3 top-3 rounded-md border border-red-500/50 bg-red-950/90 px-3 py-1.5 text-xs text-red-200">
            {error}
          </div>
        ) : null}
        <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-ink-900/80 px-2 py-1 text-[10px] text-ink-400">
          Drag bottom → top to link parent → child · drag side ↔ side to link spouses
        </div>
      </div>

      <aside className="w-full shrink-0 space-y-3 overflow-y-auto md:w-64">
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" variant="secondary" onClick={() => addRelative('none')}>
            <Plus className="h-3.5 w-3.5" /> Person
          </Button>
          <Button size="sm" variant="secondary" disabled={!member} onClick={() => addRelative('child')}>
            <Baby className="h-3.5 w-3.5" /> Child
          </Button>
          <Button size="sm" variant="secondary" disabled={!member} onClick={() => addRelative('parent')}>
            <UserPlus className="h-3.5 w-3.5" /> Parent
          </Button>
          <Button size="sm" variant="secondary" disabled={!member} onClick={() => addRelative('spouse')}>
            <Heart className="h-3.5 w-3.5" /> Spouse
          </Button>
        </div>

        {member ? (
          <div className="space-y-2 rounded-lg border border-ink-700 p-3">
            <div>
              <Label htmlFor="fm-name">Name</Label>
              <Input
                id="fm-name"
                value={member.name}
                onChange={(e) => s.familyUpdateMember(tree.id, member.id, { name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="fm-born">Born</Label>
                <Input id="fm-born" value={member.born} onChange={(e) => s.familyUpdateMember(tree.id, member.id, { born: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="fm-died">Died</Label>
                <Input id="fm-died" value={member.died} onChange={(e) => s.familyUpdateMember(tree.id, member.id, { died: e.target.value })} />
              </div>
            </div>
            <div>
              <Label htmlFor="fm-char">Linked character</Label>
              <Select
                id="fm-char"
                value={member.characterId ?? ''}
                onChange={(e) => s.familyUpdateMember(tree.id, member.id, { characterId: e.target.value || null })}
              >
                <option value="">— none —</option>
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.data.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              size="sm"
              variant="danger"
              className="w-full"
              onClick={() => {
                s.familyRemoveMember(tree.id, member.id);
                setSelectedMember(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove person
            </Button>
          </div>
        ) : link ? (
          <div className="space-y-2 rounded-lg border border-ink-700 p-3 text-sm text-ink-200">
            <div>
              {link.kind === 'parent' ? (
                <>
                  <b>{names.get(link.from)}</b> is a parent of <b>{names.get(link.to)}</b>
                </>
              ) : (
                <>
                  <b>{names.get(link.from)}</b> and <b>{names.get(link.to)}</b> are spouses
                </>
              )}
            </div>
            <Button
              size="sm"
              variant="danger"
              className="w-full"
              onClick={() => {
                s.familyRemoveLink(tree.id, link.id);
                setSelectedLink(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove link
            </Button>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-lg border border-dashed border-ink-700 p-3 text-xs text-ink-400">
            <Users className="mt-0.5 h-4 w-4 shrink-0" />
            Select a person to edit them or add relatives. Generations lay themselves out automatically, and impossible
            links (self-parenting, cycles, more than two parents) are rejected.
          </div>
        )}
      </aside>
    </div>
  );
}

export function FamilyBoardDialog() {
  const treeId = useCanvasStore((s) => s.familyBoardId);
  const close = useCanvasStore((s) => s.openFamilyBoard);
  const node = useCanvasStore((s) => s.nodes.find((n) => n.id === treeId));
  const tree = node && node.data.type === 'familyTree' ? node.data : null;

  return (
    <Dialog open={!!tree} onOpenChange={(o) => !o && close(null)}>
      {tree ? (
        <DialogContent title={`${tree.name} — family board`} className="max-w-5xl" onOpenAutoFocus={(e) => e.preventDefault()}>
          <ReactFlowProvider>
            <Board tree={tree} />
          </ReactFlowProvider>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
