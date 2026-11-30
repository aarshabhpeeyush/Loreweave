'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import { loadWorld } from '@/lib/persistence/localStore';
import { computeGenerations } from '@/lib/familyTree';
import {
  ENTITY_META,
  ENTITY_TYPES,
  FIELD_DEFS,
  RELATION_META,
  relationDisplayLabel,
  type Entity,
  type WorldDoc,
} from '@/lib/schemas/entities';
import { TYPE_ICONS } from '@/components/nodes/typeIcons';
import { RichTextView } from '@/components/sidebar/RichText';
import { useAssetUrl } from '@/lib/hooks/useAssetUrl';
import { MapView } from '@/components/map/MapView';
import { themeVars, typeColor } from '@/lib/theme';
import { locationAncestors } from '@/lib/schemas/entities';

function useWorld(worldId: string) {
  const [doc, setDoc] = useState<WorldDoc | null | undefined>(undefined);
  useEffect(() => {
    loadWorld(worldId).then((r) => setDoc(r.doc));
  }, [worldId]);
  return doc;
}

function Shell({ doc, children }: { doc: WorldDoc; children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-8 sm:px-6" style={themeVars(doc.theme)}>
      <nav className="mb-6 flex flex-wrap items-center gap-3 text-sm">
        <Link href={`/world/${doc.id}/wiki`} className="font-display text-lg text-accent">
          {doc.name} · Wiki
        </Link>
        <Link href={`/world/${doc.id}`} className="ml-auto inline-flex items-center gap-1 rounded-md border border-ink-600 px-2.5 py-1 text-ink-200 hover:bg-ink-800">
          <LayoutDashboard className="h-4 w-4" /> Back to canvas
        </Link>
      </nav>
      {children}
    </div>
  );
}

function Missing() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-2 text-ink-300">
      Not found in this browser.
      <Link href="/" className="text-accent underline">
        All worlds
      </Link>
    </div>
  );
}

/** Wiki index: every entity grouped by type. */
export function WikiIndex({ worldId }: { worldId: string }) {
  const doc = useWorld(worldId);
  if (doc === undefined) return <div className="p-8 text-ink-400">Loading…</div>;
  if (!doc) return <Missing />;
  return (
    <Shell doc={doc}>
      <h1 className="font-display text-3xl text-ink-100">{doc.name}</h1>
      {doc.nodes.length === 0 ? <p className="mt-4 text-ink-400">No entries yet — add some on the canvas.</p> : null}
      {ENTITY_TYPES.map((t) => {
        const items = doc.nodes.filter((n) => n.data.type === t).sort((a, b) => a.data.name.localeCompare(b.data.name));
        if (!items.length) return null;
        const Icon = TYPE_ICONS[t];
        return (
          <section key={t} className="mt-6">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: typeColor(doc.theme, t) }}>
              <Icon className="h-3.5 w-3.5" /> {ENTITY_META[t].plural}
            </h2>
            <ul className="divide-y divide-ink-800 rounded-lg border border-ink-700 bg-ink-900">
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={`/world/${doc.id}/wiki/${n.id}`} className="block px-4 py-2.5 hover:bg-ink-800">
                    <span className="font-display text-ink-100">{n.data.name || 'Untitled'}</span>
                    {n.data.tagline ? <span className="ml-2 text-sm italic text-ink-400">{n.data.tagline}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Shell>
  );
}

function fieldText(e: Entity, key: string, byId?: Map<string, Entity>) {
  const v = (e as Record<string, unknown>)[key];
  if (key === 'speciesId' || key === 'parentId') return v ? (byId?.get(String(v))?.name ?? '') : '';
  return Array.isArray(v) ? v.join(', ') : String(v ?? '');
}

/** Article view of a single entity, with links to related entries. */
export function WikiArticle({ worldId, entityId }: { worldId: string; entityId: string }) {
  const doc = useWorld(worldId);
  const node = doc?.nodes.find((n) => n.id === entityId);
  const image = useAssetUrl(worldId, node?.data.imageId);
  const byId = useMemo(() => new Map(doc?.nodes.map((n) => [n.id, n.data]) ?? []), [doc]);

  if (doc === undefined) return <div className="p-8 text-ink-400">Loading…</div>;
  if (!doc || !node) return <Missing />;
  const e = node.data;
  const meta = { ...ENTITY_META[e.type], color: typeColor(doc.theme, e.type) };
  const Icon = TYPE_ICONS[e.type];
  const outgoing = doc.edges.filter((r) => r.source === e.id);
  const incoming = doc.edges.filter((r) => r.target === e.id);

  return (
    <Shell doc={doc}>
      <Link href={`/world/${doc.id}/wiki`} className="mb-4 inline-flex items-center gap-1 text-xs text-ink-400 hover:text-ink-200">
        <ArrowLeft className="h-3 w-3" /> All entries
      </Link>
      <article>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="mb-4 max-h-80 w-full rounded-xl object-cover" />
        ) : null}
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: meta.color }}>
          <Icon className="h-3.5 w-3.5" /> {e.type === 'custom' && e.kindLabel ? e.kindLabel : meta.label}
        </div>
        <h1 className="mt-1 font-display text-4xl text-ink-100">{e.name || 'Untitled'}</h1>
        {e.tagline ? <p className="mt-1 text-lg italic text-ink-300">{e.tagline}</p> : null}
        {e.tags.length ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {e.tags.map((t) => (
              <span key={t} className="rounded-full px-2 py-0.5 text-xs" style={{ background: `${meta.color}22`, color: meta.color }}>
                #{t}
              </span>
            ))}
          </div>
        ) : null}

        <dl className="mt-6 grid gap-x-6 gap-y-3 rounded-xl border border-ink-700 bg-ink-900 p-4 sm:grid-cols-2">
          {[
            ...FIELD_DEFS[e.type].map((f) => {
              const raw = (e as Record<string, unknown>)[f.key];
              return { label: f.label, value: fieldText(e, f.key, byId), href: f.kind === 'ref' && raw ? `/world/${doc.id}/wiki/${String(raw)}` : null };
            }),
            ...e.customFields.map((c) => ({ label: c.label, value: c.value, href: null })),
            ...(e.type === 'character' && !e.speciesId && e.species ? [{ label: 'Species', value: e.species, href: null }] : []),
          ]
            .filter((f) => f.value)
            .map((f, i) => (
              <div key={`${f.label}-${i}`}>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{f.label}</dt>
                <dd className="whitespace-pre-wrap text-sm text-ink-100">
                  {f.href ? (
                    <Link href={f.href} className="underline decoration-ink-600 hover:decoration-accent">
                      {f.value}
                    </Link>
                  ) : (
                    f.value
                  )}
                </dd>
              </div>
            ))}
        </dl>

        {e.type === 'location' ? <Breadcrumb doc={doc} id={e.id} /> : null}
        {e.type === 'location' || e.type === 'world' ? <PlacesInside doc={doc} id={e.id} /> : null}
        {e.type === 'species' ? <SpeciesMembers doc={doc} id={e.id} /> : null}
        {e.type === 'map' ? (
          <div className="mt-6 overflow-hidden rounded-xl border border-ink-700">
            <MapView
              paper={e.paper}
              elements={e.elements}
              entityName={(id) => byId.get(id)?.name}
              pinHref={(id) => (byId.has(id) ? `/world/${doc.id}/wiki/${id}` : null)}
              className="block h-auto w-full"
            />
          </div>
        ) : null}
        {e.type === 'familyTree' && e.members.length ? <Lineage tree={e} byId={byId} worldId={doc.id} /> : null}

        {e.body ? (
          <div className="mt-6">
            <RichTextView html={e.body} />
          </div>
        ) : null}

        {outgoing.length || incoming.length ? (
          <section className="mt-8">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Relationships</h2>
            <ul className="space-y-1.5 text-sm">
              {outgoing.map((r) => (
                <li key={r.id}>
                  <span style={{ color: RELATION_META[r.data.relationType].color }}>{relationDisplayLabel(r.data)}</span>{' '}
                  <Link href={`/world/${doc.id}/wiki/${r.target}`} className="text-ink-100 underline decoration-ink-600 hover:decoration-accent">
                    {byId.get(r.target)?.name ?? 'unknown'}
                  </Link>
                </li>
              ))}
              {incoming.map((r) => (
                <li key={r.id}>
                  <Link href={`/world/${doc.id}/wiki/${r.source}`} className="text-ink-100 underline decoration-ink-600 hover:decoration-accent">
                    {byId.get(r.source)?.name ?? 'unknown'}
                  </Link>{' '}
                  <span style={{ color: RELATION_META[r.data.relationType].color }}>{relationDisplayLabel(r.data)}</span> {e.name}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
    </Shell>
  );
}

function Breadcrumb({ doc, id }: { doc: WorldDoc; id: string }) {
  const chain = locationAncestors(
    doc.nodes.map((n) => n.data),
    id,
  );
  if (!chain.length) return null;
  return (
    <p className="mt-4 text-sm text-ink-400">
      Part of{' '}
      {chain.map((c, i) => (
        <span key={c.id}>
          {i ? ' › ' : ''}
          <Link href={`/world/${doc.id}/wiki/${c.id}`} className="text-ink-200 underline decoration-ink-600">
            {c.name}
          </Link>
        </span>
      ))}
    </p>
  );
}

function PlacesInside({ doc, id }: { doc: WorldDoc; id: string }) {
  const kids = doc.nodes.filter((n) => n.data.type === 'location' && n.data.parentId === id);
  if (!kids.length) return null;
  const color = typeColor(doc.theme, 'location');
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Places inside</h2>
      <div className="flex flex-wrap gap-1.5">
        {kids.map((k) => (
          <Link key={k.id} href={`/world/${doc.id}/wiki/${k.id}`} className="rounded-full px-2.5 py-1 text-sm" style={{ background: `${color}22`, color }}>
            {k.data.name}
            {k.data.type === 'location' && k.data.kind ? <span className="ml-1 text-xs opacity-70">({k.data.kind})</span> : null}
          </Link>
        ))}
      </div>
    </section>
  );
}

function SpeciesMembers({ doc, id }: { doc: WorldDoc; id: string }) {
  const chars = doc.nodes.filter((n) => n.data.type === 'character' && n.data.speciesId === id);
  if (!chars.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Characters of this species</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {chars.map((c) => (
          <li key={c.id}>
            <Link href={`/world/${doc.id}/wiki/${c.id}`} className="text-ink-100 underline decoration-ink-600">
              {c.data.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Lineage({ tree, byId, worldId }: { tree: Extract<Entity, { type: 'familyTree' }>; byId: Map<string, Entity>; worldId: string }) {
  const gens = computeGenerations(tree);
  const rows = new Map<number, typeof tree.members>();
  for (const m of tree.members) rows.set(gens.get(m.id) ?? 0, [...(rows.get(gens.get(m.id) ?? 0) ?? []), m]);
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Lineage</h2>
      <ol className="space-y-2">
        {[...rows.entries()]
          .sort(([a], [b]) => a - b)
          .map(([g, members], idx, all) => (
            <li key={g} className="rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm">
              {idx > 0 && g - all[idx - 1][0] > 1 ? (
                <div className="-mt-1 mb-1 text-center text-xs italic text-accent">
                  ⋯ {tree.links.find((l) => l.kind === 'descendant' && members.some((m) => m.id === l.to))?.label || 'time skip'} ⋯
                </div>
              ) : null}
              <span className="mr-2 text-xs text-ink-400">
                {members.find((m) => m.role === 'family' && m.era)?.era ?? `Generation ${idx + 1}`}
              </span>
              {members.map((m, i) => (
                <span key={m.id}>
                  {i ? ', ' : ''}
                  {m.characterId && byId.has(m.characterId) ? (
                    <Link href={`/world/${worldId}/wiki/${m.characterId}`} className="text-ink-100 underline decoration-ink-600">
                      {m.name}
                    </Link>
                  ) : (
                    <span className="text-ink-100">{m.name}</span>
                  )}
                  {m.born || m.died ? <span className="text-ink-500"> ({m.born || '?'}–{m.died})</span> : null}
                </span>
              ))}
            </li>
          ))}
      </ol>
    </section>
  );
}
