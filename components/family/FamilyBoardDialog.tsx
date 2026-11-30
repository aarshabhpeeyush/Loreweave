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
import { Baby, Clock, Handshake, Heart, PawPrint, Plus, Trash2, UserPlus, Users, UsersRound } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { FAMILY_ERROR_TEXT, layoutFamilyTree } from '@/lib/familyTree';
import {
  FAMILY_LINK_KINDS,
  FAMILY_LINK_META,
  FAMILY_ROLES,
  type FamilyLinkKind,
  type FamilyMember,
  type FamilyRole,
  type FamilyTreeEntity,
} from '@/lib/schemas/entities';
import { cn } from '@/lib/utils';

type MemberNode = Node<{ member: FamilyMember; generation: number }, 'member'>;
type BandNode = Node<{ text: string; kind: 'era' | 'skip'; width: number }, 'band'>;

const ROLE_LABEL: Record<FamilyRole, string> = { family: 'Family member', ally: 'Ally / retainer', pet: 'Pet / companion' };
const ROLE_BADGE: Record<FamilyRole, string> = { family: '', ally: '🤝', pet: '🐾' };
const DIRECTED: FamilyLinkKind[] = ['parent', 'descendant', 'pet'];
const NW = 170;
const NH = 52;
const GUTTER = 190;

const MemberCard = memo(function MemberCard({ data, selected }: NodeProps<MemberNode>) {
  const m = data.member;
  const ring = m.role === 'family' ? '#323949' : FAMILY_LINK_META[m.role === 'pet' ? 'pet' : 'ally'].color;
  return (
    <div
      className="rounded-lg border bg-ink-800 px-3 py-2 text-center shadow"
      style={{ width: NW, borderColor: selected ? '#e0c050' : ring, borderStyle: m.role === 'family' ? 'solid' : 'dashed' }}
      data-testid="family-member"
    >
      <Handle id="top" type="source" position={Position.Top} style={{ background: '#e0c050' }} />
      <Handle id="left" type="source" position={Position.Left} style={{ background: '#e07cc0' }} />
      <Handle id="right" type="source" position={Position.Right} style={{ background: '#e07cc0' }} />
      <Handle id="bottom" type="source" position={Position.Bottom} style={{ background: '#e0c050' }} />
      <div className="truncate font-display text-sm font-semibold text-ink-100">
        {ROLE_BADGE[m.role]} {m.name || 'Unnamed'}
      </div>
      <div className="truncate text-[10px] text-ink-400">
        {m.born || m.died ? `${m.born || '?'} – ${m.died}` : m.role === 'family' ? `Generation ${data.generation + 1}` : ROLE_LABEL[m.role]}
      </div>
    </div>
  );
});

const BandLabel = memo(function BandLabel({ data }: NodeProps<BandNode>) {
  return data.kind === 'era' ? (
    <div className="pointer-events-none w-[170px] text-right font-display text-sm italic text-amber-300/90">{data.text}</div>
  ) : (
    <div className="pointer-events-none flex items-center gap-2 text-xs text-amber-200/80" style={{ width: data.width }}>
      <span className="h-px flex-1 border-t border-dashed border-amber-300/40" />⋯ {data.text} ⋯
      <span className="h-px flex-1 border-t border-dashed border-amber-300/40" />
    </div>
  );
});

const nodeTypes = { member: MemberCard, band: BandLabel };

function Board({ tree }: { tree: FamilyTreeEntity }) {
  const s = useCanvasStore();
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [pending, setPending] = useState<{ a: string; b: string; fromTop: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const L = useMemo(() => layoutFamilyTree(tree, { nodeWidth: NW, nodeHeight: NH, rankGap: 80, nodeGap: 40 }), [tree]);
  const eras = useMemo(() => [...new Set(tree.members.map((m) => m.era.trim()).filter(Boolean))], [tree.members]);

  const nodes: (MemberNode | BandNode)[] = [
    ...tree.members.map(
      (m): MemberNode => ({
        id: m.id,
        type: 'member',
        position: L.positions[m.id],
        data: { member: m, generation: L.generations.get(m.id) ?? 0 },
        selected: m.id === selectedMember,
        draggable: false,
      }),
    ),
    ...[...L.rowEras.entries()].map(
      ([row, era]): BandNode => ({
        id: `era-${row}`,
        type: 'band',
        position: { x: -GUTTER, y: L.rowY(row) + NH / 2 - 10 },
        data: { text: era, kind: 'era', width: 0 },
        draggable: false,
        selectable: false,
        connectable: false,
      }),
    ),
    ...L.skipRows.map(
      (sr): BandNode => ({
        id: `skip-${sr.row}`,
        type: 'band',
        position: { x: -40, y: L.rowY(sr.row) + NH / 2 - 8 },
        data: { text: sr.label, kind: 'skip', width: L.width + 80 },
        draggable: false,
        selectable: false,
        connectable: false,
      }),
    ),
  ];

  const edges: Edge[] = tree.links.map((l) => {
    const meta = FAMILY_LINK_META[l.kind];
    const base = { id: l.id, source: l.from, target: l.to, selected: l.id === selectedLink, label: l.label || undefined };
    if (l.kind === 'parent' || l.kind === 'descendant') {
      return {
        ...base,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'smoothstep',
        style: { stroke: meta.color, strokeWidth: 2, strokeDasharray: l.kind === 'descendant' ? '8 6' : undefined },
        labelStyle: { fill: '#e2c98f', fontSize: 11 },
        labelBgStyle: { fill: '#11141b' },
      };
    }
    const leftToRight = L.positions[l.from].x < L.positions[l.to].x;
    return {
      ...base,
      sourceHandle: leftToRight ? 'right' : 'left',
      targetHandle: leftToRight ? 'left' : 'right',
      type: 'straight',
      style: { stroke: meta.color, strokeWidth: 2, strokeDasharray: l.kind === 'spouse' ? '6 4' : '2 5' },
    };
  });

  const tryLink = (kind: FamilyLinkKind, from: string, to: string, label = '') => {
    const r = s.familyAddLink(tree.id, { kind, from, to, label });
    setError(r.ok ? null : FAMILY_ERROR_TEXT[r.reason]);
    return r.ok;
  };

  const onConnect = (c: Connection) => {
    if (!c.source || !c.target || c.source === c.target) return;
    setPending({ a: c.source, b: c.target, fromTop: c.sourceHandle === 'top' });
  };

  const choosePending = (kind: FamilyLinkKind) => {
    if (!pending) return;
    // Dragging from a top handle means the source is the lower (child) end.
    const [from, to] = DIRECTED.includes(kind) && pending.fromTop ? [pending.b, pending.a] : [pending.a, pending.b];
    tryLink(kind, from, to, kind === 'descendant' ? 'time skip' : '');
    setPending(null);
  };

  type Rel = 'none' | 'child' | 'parent' | 'spouse' | 'sibling' | 'descendant' | 'ally' | 'pet';
  const addRelative = (relation: Rel) => {
    const anchor = tree.members.find((m) => m.id === selectedMember);
    const role: FamilyRole = relation === 'ally' ? 'ally' : relation === 'pet' ? 'pet' : 'family';
    const names: Record<Rel, string> = {
      none: 'New person',
      child: 'New child',
      parent: 'New parent',
      spouse: 'New spouse',
      sibling: 'New sibling',
      descendant: 'Descendant',
      ally: 'New ally',
      pet: 'New pet',
    };
    const id = s.familyAddMember(tree.id, {
      name: names[relation],
      role,
      era: relation === 'descendant' || !anchor ? '' : anchor.era,
    });
    if (!id) return;
    if (anchor && relation !== 'none') {
      if (relation === 'child') tryLink('parent', anchor.id, id);
      if (relation === 'parent') tryLink('parent', id, anchor.id);
      if (relation === 'spouse') tryLink('spouse', anchor.id, id);
      if (relation === 'sibling') tryLink('sibling', anchor.id, id);
      if (relation === 'descendant') tryLink('descendant', anchor.id, id, 'time skip');
      if (relation === 'ally') tryLink('ally', anchor.id, id);
      if (relation === 'pet') tryLink('pet', anchor.id, id);
    }
    setSelectedMember(id);
    setSelectedLink(null);
  };

  const member = tree.members.find((m) => m.id === selectedMember) ?? null;
  const link = tree.links.find((l) => l.id === selectedLink) ?? null;
  const linkable = s.nodes.filter((n) => n.data.type === 'character' || n.data.type === 'species');
  const names = new Map(tree.members.map((m) => [m.id, m.name]));

  const quick: { rel: Rel; label: string; icon: typeof Plus }[] = [
    { rel: 'child', label: 'Child', icon: Baby },
    { rel: 'parent', label: 'Parent', icon: UserPlus },
    { rel: 'spouse', label: 'Spouse', icon: Heart },
    { rel: 'sibling', label: 'Sibling', icon: UsersRound },
    { rel: 'descendant', label: 'Time skip', icon: Clock },
    { rel: 'ally', label: 'Ally', icon: Handshake },
    { rel: 'pet', label: 'Pet', icon: PawPrint },
  ];

  return (
    <div className="flex h-[72vh] flex-col gap-3 md:flex-row">
      <div className="relative min-h-[300px] flex-1 overflow-hidden rounded-lg border border-ink-700 bg-ink-950">
        <ReactFlow<MemberNode | BandNode>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Loose}
          connectionRadius={40}
          onConnect={onConnect}
          onNodeClick={(_, n) => {
            if (n.type !== 'member') return;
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
            setPending(null);
          }}
          nodesDraggable={false}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{ padding: 0.2, maxZoom: 1.2 }}
          minZoom={0.1}
          proOptions={{ hideAttribution: true }}
          colorMode="dark"
        >
          <Background gap={20} color="#232835" />
          <Controls showInteractive={false} />
        </ReactFlow>
        {pending ? (
          <div role="dialog" aria-label="Choose link type" className="absolute left-1/2 top-3 z-10 w-72 -translate-x-1/2 rounded-lg border border-ink-600 bg-ink-900 p-2 shadow-xl">
            <div className="mb-1.5 px-1 text-xs text-ink-300">
              Link <b>{names.get(pending.a)}</b> and <b>{names.get(pending.b)}</b> as…
            </div>
            <div className="grid grid-cols-2 gap-1">
              {FAMILY_LINK_KINDS.map((k) => (
                <button
                  key={k}
                  onClick={() => choosePending(k)}
                  className="rounded-md border border-ink-700 px-2 py-1.5 text-left text-xs text-ink-100 hover:bg-ink-700"
                  style={{ borderLeft: `3px solid ${FAMILY_LINK_META[k].color}` }}
                >
                  {FAMILY_LINK_META[k].label}
                </button>
              ))}
            </div>
            <button className="mt-1.5 w-full text-center text-[11px] text-ink-400 hover:text-ink-200" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="absolute bottom-3 left-3 rounded-md border border-red-500/50 bg-red-950/90 px-3 py-1.5 text-xs text-red-200">
            {error}
          </div>
        ) : null}
      </div>

      <aside className="w-full shrink-0 space-y-3 overflow-y-auto md:w-72">
        <Button size="sm" variant="secondary" className="w-full" onClick={() => addRelative('none')}>
          <Plus className="h-3.5 w-3.5" /> Add person
        </Button>
        <div>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
            {member ? `Add to ${member.name}` : 'Select someone to add relatives'}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {quick.map((q) => (
              <Button key={q.rel} size="sm" variant="secondary" disabled={!member} onClick={() => addRelative(q.rel)}>
                <q.icon className="h-3.5 w-3.5" /> {q.label}
              </Button>
            ))}
          </div>
        </div>

        {member ? (
          <div className="space-y-2 rounded-lg border border-ink-700 p-3">
            <div>
              <Label htmlFor="fm-name">Name</Label>
              <Input id="fm-name" value={member.name} onChange={(e) => s.familyUpdateMember(tree.id, member.id, { name: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="fm-role">Who are they?</Label>
              <Select id="fm-role" value={member.role} onChange={(e) => s.familyUpdateMember(tree.id, member.id, { role: e.target.value as FamilyRole })}>
                {FAMILY_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="fm-era">Era</Label>
              <Input
                id="fm-era"
                list="fm-eras"
                placeholder="e.g. Heian era, Modern day"
                value={member.era}
                onChange={(e) => s.familyUpdateMember(tree.id, member.id, { era: e.target.value })}
              />
              <datalist id="fm-eras">
                {eras.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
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
              <Label htmlFor="fm-char">Linked character / creature</Label>
              <Select id="fm-char" value={member.characterId ?? ''} onChange={(e) => s.familyUpdateMember(tree.id, member.id, { characterId: e.target.value || null })}>
                <option value="">— none —</option>
                {linkable.map((c) => (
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
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          </div>
        ) : link ? (
          <div className="space-y-2 rounded-lg border border-ink-700 p-3 text-sm text-ink-200">
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: FAMILY_LINK_META[link.kind].color }}>
              {FAMILY_LINK_META[link.kind].label}
            </div>
            <div>
              <b>{names.get(link.from)}</b>
              {link.kind === 'parent'
                ? ' is a parent of '
                : link.kind === 'descendant'
                  ? ' is an ancestor of '
                  : link.kind === 'pet'
                    ? ' is the companion of '
                    : ' and '}
              <b>{names.get(link.to)}</b>
              {link.kind === 'spouse' ? ' are spouses' : link.kind === 'sibling' ? ' are siblings' : link.kind === 'ally' ? ' are allies' : ''}
            </div>
            <div>
              <Label htmlFor="fl-label">Note on the line</Label>
              <Input
                id="fl-label"
                placeholder={link.kind === 'descendant' ? '~1000 years later' : 'optional'}
                value={link.label}
                onChange={(e) => s.familyUpdateLink(tree.id, link.id, { label: e.target.value })}
              />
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
            <div>
              Tip: give people an <b>era</b> (like “Heian era”) and use <b>Time skip</b> to jump forward to a far-off descendant. The
              gap gets its own labelled band. Allies and pets sit beside the person they belong to.
            </div>
          </div>
        )}
        <div className="space-y-1 text-[11px] text-ink-500">
          {FAMILY_LINK_KINDS.map((k) => (
            <div key={k} className={cn('flex items-center gap-2')}>
              <span className="inline-block h-0.5 w-5" style={{ background: FAMILY_LINK_META[k].color }} />
              {FAMILY_LINK_META[k].label}
            </div>
          ))}
        </div>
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
        <DialogContent title={`${tree.name} — family board`} className="max-w-6xl" onOpenAutoFocus={(e) => e.preventDefault()}>
          <ReactFlowProvider>
            <Board tree={tree} />
          </ReactFlowProvider>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
