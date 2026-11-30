'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { nanoid } from 'nanoid';
import { ArrowLeftRight, BookOpen, ImagePlus, MapPin, Network, PencilRuler, Plus, Trash2, X } from 'lucide-react';
import {
  ENTITY_META,
  FIELD_DEFS,
  RELATION_META,
  locationSubtree,
  validRelations,
  type Entity,
  type FieldDef,
  type RelationType,
} from '@/lib/schemas/entities';
import { TYPE_ICONS } from '@/components/nodes/typeIcons';
import { useCanvasStore, type AppEdge, type AppNode } from '@/lib/store/canvasStore';
import { putImage, whenIdle } from '@/lib/persistence/localStore';
import { useAssetUrl } from '@/lib/hooks/useAssetUrl';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { RichTextEditor } from './RichText';

/** Right-hand detail/edit panel for the current selection. */
export function EntityInspector() {
  const selectedNodes = useCanvasStore((s) => s.nodes.filter((n) => n.selected));
  const selectedEdges = useCanvasStore((s) => s.edges.filter((e) => e.selected));
  const requestDelete = useCanvasStore((s) => s.requestDelete);

  let content: React.ReactNode;
  if (selectedNodes.length === 1) content = <NodeInspector key={selectedNodes[0].id} node={selectedNodes[0]} />;
  else if (selectedNodes.length > 1)
    content = (
      <div className="space-y-3 p-4 text-sm text-ink-300">
        <p>{selectedNodes.length} entities selected.</p>
        <Button variant="danger" size="sm" onClick={() => requestDelete(selectedNodes.map((n) => n.id))}>
          <Trash2 className="h-3.5 w-3.5" /> Delete selected
        </Button>
      </div>
    );
  else if (selectedEdges.length === 1) content = <EdgeInspector key={selectedEdges[0].id} edge={selectedEdges[0]} />;
  else
    content = (
      <div className="p-4 text-sm text-ink-400">
        Select a node or relationship to edit it.
        <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-ink-500">
          <li>Drag between handles to connect.</li>
          <li>Shift-drag to box-select; Ctrl/⌘-click to multi-select.</li>
          <li>Delete removes the selection (with confirmation).</li>
          <li>Ctrl/⌘+Z to undo, Ctrl/⌘+Shift+Z to redo.</li>
        </ul>
      </div>
    );

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col overflow-y-auto border-l border-ink-700 bg-ink-900" data-testid="inspector">
      {content}
    </aside>
  );
}

function listToString(v: unknown) {
  return Array.isArray(v) ? v.join(', ') : '';
}
function stringToList(s: string) {
  return s.split(',').map((x) => x.trim()).filter(Boolean);
}

function FieldInput({ def, entity }: { def: FieldDef; entity: Entity }) {
  const update = useCanvasStore((s) => s.updateEntity);
  const raw = (entity as Record<string, unknown>)[def.key];
  const id = `f-${def.key}`;
  const set = (value: unknown) => update(entity.id, { [def.key]: value } as Partial<Entity>, { coalesce: true });
  // Lists are edited as text and parsed on blur so typing commas feels natural.
  const [listDraft, setListDraft] = useState(listToString(raw));
  const nodes = useCanvasStore((st) => st.nodes);

  if (def.kind === 'ref') {
    const banned = entity.type === 'location' ? locationSubtree(nodes.map((n) => n.data), entity.id) : new Set([entity.id]);
    const choices = nodes.filter((n) => def.refTypes?.includes(n.data.type) && !banned.has(n.id));
    const missing = def.refTypes?.length === 1 && choices.length === 0;
    const legacySpecies = entity.type === 'character' && def.key === 'speciesId' && !raw ? entity.species : '';
    return (
      <div>
        <Label htmlFor={id}>{def.label}</Label>
        <Select id={id} value={String(raw ?? '')} onChange={(e) => update(entity.id, { [def.key]: e.target.value || null } as Partial<Entity>)}>
          <option value="">— none —</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.data.name || 'Untitled'}
            </option>
          ))}
        </Select>
        {missing ? (
          <p className="mt-1 text-[11px] text-ink-500">Add a {ENTITY_META[def.refTypes![0]].label} node to pick one here.</p>
        ) : null}
        {legacySpecies ? <p className="mt-1 text-[11px] text-ink-500">Old text value: {legacySpecies}</p> : null}
      </div>
    );
  }
  if (def.kind === 'combo') {
    return (
      <div>
        <Label htmlFor={id}>{def.label}</Label>
        <Input id={id} list={`${id}-opts`} value={String(raw ?? '')} placeholder={def.placeholder} onChange={(e) => set(e.target.value)} />
        <datalist id={`${id}-opts`}>
          {def.options?.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={id}>{def.label}</Label>
      {def.kind === 'textarea' ? (
        <Textarea id={id} value={String(raw ?? '')} placeholder={def.placeholder} onChange={(e) => set(e.target.value)} />
      ) : def.kind === 'select' ? (
        <Select id={id} value={String(raw ?? '')} onChange={(e) => set(e.target.value)}>
          {def.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Select>
      ) : def.kind === 'list' ? (
        <Input
          id={id}
          value={listDraft}
          placeholder={def.placeholder}
          onChange={(e) => {
            setListDraft(e.target.value);
            set(stringToList(e.target.value));
          }}
          onBlur={() => setListDraft(listToString((useCanvasStore.getState().nodes.find((n) => n.id === entity.id)?.data as Record<string, unknown>)?.[def.key]))}
        />
      ) : (
        <Input id={id} value={String(raw ?? '')} placeholder={def.placeholder} onChange={(e) => set(e.target.value)} />
      )}
    </div>
  );
}

function NodeInspector({ node }: { node: AppNode }) {
  const e = node.data;
  const worldId = useCanvasStore((s) => s.worldId)!;
  const update = useCanvasStore((s) => s.updateEntity);
  const requestDelete = useCanvasStore((s) => s.requestDelete);
  const openFamilyBoard = useCanvasStore((s) => s.openFamilyBoard);
  const openMapEditor = useCanvasStore((s) => s.openMapEditor);
  const addSubLocation = useCanvasStore((s) => s.addSubLocation);
  const select = useCanvasStore((s) => s.select);
  const allNodes = useCanvasStore((s) => s.nodes);
  const subLocations = allNodes
    .filter((n) => n.data.type === 'location' && n.data.parentId === e.id)
    .map((n) => ({ id: n.id, name: n.data.name }));
  const meta = ENTITY_META[e.type];
  const Icon = TYPE_ICONS[e.type];
  const image = useAssetUrl(worldId, e.imageId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tagDraft, setTagDraft] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const set = (patch: Partial<Entity>, coalesce = true) => update(e.id, patch, { coalesce });

  const addTag = () => {
    const t = tagDraft.trim().replace(/^#/, '');
    if (t && !e.tags.includes(t)) set({ tags: [...e.tags, t] }, false);
    setTagDraft('');
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md" style={{ background: `${meta.color}26`, color: meta.color }}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: meta.color }}>
          {meta.label}
        </span>
        <Link
          href={`/world/${worldId}/wiki/${e.id}`}
          onClick={() => void whenIdle()}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-ink-300 hover:bg-ink-700 hover:text-ink-100"
        >
          <BookOpen className="h-3.5 w-3.5" /> Article
        </Link>
      </div>

      <div>
        <Label htmlFor="f-name">Name</Label>
        <Input id="f-name" value={e.name} onChange={(ev) => set({ name: ev.target.value })} className="font-display text-base" />
      </div>
      <div>
        <Label htmlFor="f-tagline">Tagline</Label>
        <Input id="f-tagline" value={e.tagline} placeholder="One-line hook" onChange={(ev) => set({ tagline: ev.target.value })} />
      </div>

      <div>
        <Label>{e.type === 'location' ? 'Map / image' : e.type === 'character' ? 'Portrait' : 'Cover image'}</Label>
        {image ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" className="max-h-40 w-full rounded-md object-cover" />
            <button
              className="absolute right-1 top-1 rounded bg-ink-950/80 p-1 text-ink-200 hover:text-white"
              onClick={() => set({ imageId: null }, false)}
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="w-full" onClick={() => fileRef.current?.click()}>
            <ImagePlus className="h-3.5 w-3.5" /> Upload image
          </Button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (ev) => {
            const file = ev.target.files?.[0];
            ev.target.value = '';
            if (!file) return;
            if (file.size > 15 * 1024 * 1024) {
              setUploadError('Image is larger than 15 MB.');
              return;
            }
            try {
              const id = await putImage(worldId, file);
              setUploadError(null);
              set({ imageId: id }, false);
            } catch {
              setUploadError('Could not read that image.');
            }
          }}
        />
        {uploadError ? <p className="mt-1 text-xs text-red-300">{uploadError}</p> : null}
      </div>

      {FIELD_DEFS[e.type].map((def) => (
        <FieldInput key={def.key} def={def} entity={e} />
      ))}

      {e.type === 'location' || e.type === 'world' ? (
        <div>
          <Label>{e.type === 'world' ? 'Top-level places' : 'Places inside'}</Label>
          <div className="mb-1.5 flex flex-wrap gap-1">
            {subLocations.length === 0 ? <span className="text-[11px] text-ink-500">None yet</span> : null}
            {subLocations.map((c) => (
              <button
                key={c.id}
                onClick={() => select([c.id])}
                className="inline-flex items-center gap-1 rounded-full bg-ink-700 px-2 py-0.5 text-[11px] text-ink-200 hover:bg-ink-600"
              >
                <MapPin className="h-3 w-3" /> {c.name}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" className="w-full" onClick={() => addSubLocation(e.id)} data-testid="add-sub-location">
            <Plus className="h-3.5 w-3.5" /> Add a place inside {e.name || 'this'}
          </Button>
        </div>
      ) : null}

      {e.type === 'map' ? (
        <Button size="sm" className="w-full" onClick={() => openMapEditor(e.id)}>
          <PencilRuler className="h-3.5 w-3.5" /> Open map maker
        </Button>
      ) : null}

      {e.type === 'familyTree' ? (
        <Button variant="secondary" size="sm" className="w-full" onClick={() => openFamilyBoard(e.id)}>
          <Network className="h-3.5 w-3.5" /> Open family board ({e.members.length} members)
        </Button>
      ) : null}

      <div>
        <Label htmlFor="f-tag">Tags</Label>
        <div className="mb-1.5 flex flex-wrap gap-1">
          {e.tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-ink-700 px-2 py-0.5 text-[11px] text-ink-200">
              #{t}
              <button onClick={() => set({ tags: e.tags.filter((x) => x !== t) }, false)} aria-label={`Remove tag ${t}`}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <Input
          id="f-tag"
          value={tagDraft}
          placeholder="Add tag and press Enter"
          onChange={(ev) => setTagDraft(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' || ev.key === ',') {
              ev.preventDefault();
              addTag();
            }
          }}
          onBlur={addTag}
        />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <Label className="mb-0">Custom fields</Label>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set({ customFields: [...e.customFields, { id: nanoid(8), label: '', value: '' }] }, false)}
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </Button>
        </div>
        <div className="space-y-1.5">
          {e.customFields.map((f, i) => (
            <div key={f.id} className="flex gap-1">
              <Input
                aria-label="Field name"
                value={f.label}
                placeholder="Field"
                className="w-24 shrink-0"
                onChange={(ev) => {
                  const next = [...e.customFields];
                  next[i] = { ...f, label: ev.target.value };
                  set({ customFields: next });
                }}
              />
              <Input
                aria-label="Field value"
                value={f.value}
                placeholder="Value"
                onChange={(ev) => {
                  const next = [...e.customFields];
                  next[i] = { ...f, value: ev.target.value };
                  set({ customFields: next });
                }}
              />
              <button
                className="shrink-0 rounded px-1 text-ink-400 hover:bg-ink-700 hover:text-red-300"
                onClick={() => set({ customFields: e.customFields.filter((x) => x.id !== f.id) }, false)}
                aria-label="Remove field"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label>Notes</Label>
        <RichTextEditor value={e.body} onChange={(html) => set({ body: html })} />
      </div>

      <Button variant="danger" size="sm" className="w-full" onClick={() => requestDelete([e.id])}>
        <Trash2 className="h-3.5 w-3.5" /> Delete {meta.label.toLowerCase()}
      </Button>
    </div>
  );
}

function EdgeInspector({ edge }: { edge: AppEdge }) {
  const updateEdge = useCanvasStore((s) => s.updateEdge);
  const deleteEdges = useCanvasStore((s) => s.deleteEdges);
  const nodes = useCanvasStore((s) => s.nodes);
  const [error, setError] = useState<string | null>(null);
  const data = edge.data ?? { relationType: 'related' as RelationType, label: '' };
  const src = nodes.find((n) => n.id === edge.source)?.data;
  const tgt = nodes.find((n) => n.id === edge.target)?.data;
  const options = src && tgt ? validRelations(src.type, tgt.type) : [];
  const fits = options.some((o) => o.type === data.relationType && !o.reversed);
  const color = RELATION_META[data.relationType].color;

  return (
    <div className="space-y-4 p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Relationship</div>
      <div className="rounded-md bg-ink-800 p-2 text-sm text-ink-200">
        <b>{src?.name ?? '?'}</b> <span style={{ color }}>{data.label || RELATION_META[data.relationType].label}</span>{' '}
        <b>{tgt?.name ?? '?'}</b>
      </div>
      <div>
        <Label htmlFor="r-type">Type</Label>
        <Select
          id="r-type"
          value={data.relationType}
          onChange={(ev) => {
            const [type, rev] = ev.target.value.split('|');
            const r = updateEdge(edge.id, { relationType: type as RelationType }, { reverse: rev === 'r' });
            setError(r.ok ? null : r.reason);
          }}
        >
          {!fits ? <option value={data.relationType}>{RELATION_META[data.relationType].label} (does not fit, pick another)</option> : null}
          {options.map((o) => (
            <option key={`${o.type}|${o.reversed ? 'r' : ''}`} value={o.reversed ? `${o.type}|r` : o.type}>
              {o.reversed ? `${tgt?.name} ${RELATION_META[o.type].label} ${src?.name}` : RELATION_META[o.type].label}
            </option>
          ))}
        </Select>
        {error ? <p className="mt-1 text-xs text-red-300">Rejected: {error}.</p> : null}
        <p className="mt-1 text-[11px] text-ink-500">
          Only relationships that make sense for a {src ? ENTITY_META[src.type].label.toLowerCase() : '?'} and a{' '}
          {tgt ? ENTITY_META[tgt.type].label.toLowerCase() : '?'} are listed.
        </p>
      </div>
      <div>
        <Label htmlFor="r-label">Label</Label>
        <Input
          id="r-label"
          value={data.label}
          placeholder={RELATION_META[data.relationType].label}
          onChange={(ev) => updateEdge(edge.id, { label: ev.target.value })}
        />
        <p className="mt-1 text-[11px] text-ink-500">Leave blank to show the type name.</p>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => {
            const r = updateEdge(edge.id, {}, { reverse: true });
            setError(r.ok ? null : r.reason);
          }}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" /> Flip
        </Button>
        <Button variant="danger" size="sm" className="flex-1" onClick={() => deleteEdges([edge.id])}>
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </Button>
      </div>
    </div>
  );
}
