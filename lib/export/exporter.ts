/**
 * World export / import: JSON (full fidelity, round-trippable), Markdown and PNG.
 */
import { z } from 'zod';
import {
  AssetSchema,
  ENTITY_META,
  ENTITY_TYPES,
  FIELD_DEFS,
  WorldDocSchema,
  relationDisplayLabel,
  type AssetRecord,
  type Entity,
  type WorldDoc,
} from '@/lib/schemas/entities';
import { computeGenerations } from '@/lib/familyTree';
import { log } from '@/lib/logger';

export const EXPORT_FORMAT = 'loreweave-world';

export const ExportBundleSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  version: z.literal(1),
  exportedAt: z.number(),
  world: WorldDocSchema,
  assets: z.array(AssetSchema).default([]),
});
export type ExportBundle = z.infer<typeof ExportBundleSchema>;

/* ------------------------------------------------------------------ */
/* JSON                                                                */
/* ------------------------------------------------------------------ */

export function toJson(world: WorldDoc, assets: AssetRecord[]): string {
  const bundle: ExportBundle = { format: EXPORT_FORMAT, version: 1, exportedAt: Date.now(), world, assets };
  try {
    const text = JSON.stringify(bundle, null, 2);
    log.export({ format: 'json', entityCount: world.nodes.length, outcome: 'success' });
    return text;
  } catch (err) {
    log.export({ format: 'json', entityCount: world.nodes.length, outcome: 'failure', error: String(err) });
    throw err;
  }
}

export class ImportError extends Error {}

export function parseJson(text: string): ExportBundle {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    log.export({ format: 'import', entityCount: 0, outcome: 'failure', error: 'not JSON' });
    throw new ImportError('That file is not valid JSON.');
  }
  const parsed = ExportBundleSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const msg = `Not a Loreweave world file (${first.path.join('.') || 'root'}: ${first.message}).`;
    log.export({ format: 'import', entityCount: 0, outcome: 'failure', error: msg });
    throw new ImportError(msg);
  }
  log.export({ format: 'import', entityCount: parsed.data.world.nodes.length, outcome: 'success' });
  return parsed.data;
}

/* ------------------------------------------------------------------ */
/* Markdown                                                            */
/* ------------------------------------------------------------------ */

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

/** Minimal TipTap-HTML -> Markdown conversion (headings, emphasis, lists, quotes). */
export function htmlToMarkdown(html: string): string {
  if (!html) return '';
  return html
    .replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/gi, (_, l, t) => `\n${'#'.repeat(Math.min(6, Number(l) + 2))} ${t}\n`)
    .replace(/<(strong|b)>(.*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)>(.*?)<\/\1>/gi, '_$2_')
    .replace(/<code>(.*?)<\/code>/gi, '`$1`')
    .replace(/<li[^>]*>\s*(?:<p>)?(.*?)(?:<\/p>)?\s*<\/li>/gi, '- $1\n')
    .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gis, (_, t) => `> ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function fieldValue(e: Entity, key: string): string {
  const v = (e as Record<string, unknown>)[key];
  if (Array.isArray(v)) return v.join(', ');
  return v == null ? '' : String(v);
}

export function toMarkdown(world: WorldDoc): string {
  const byId = new Map(world.nodes.map((n) => [n.id, n.data]));
  const out: string[] = [`# ${world.name}`, ''];
  if (world.description) out.push(world.description, '');

  for (const type of ENTITY_TYPES) {
    const items = world.nodes.filter((n) => n.data.type === type).map((n) => n.data);
    if (!items.length) continue;
    out.push(`## ${ENTITY_META[type].plural}`, '');
    for (const e of items.sort((a, b) => a.name.localeCompare(b.name))) {
      out.push(`### ${e.name}`);
      if (e.tagline) out.push(`*${e.tagline}*`);
      if (e.tags.length) out.push(`Tags: ${e.tags.map((t) => `\`${t}\``).join(' ')}`);
      out.push('');
      for (const f of FIELD_DEFS[type]) {
        const raw = fieldValue(e, f.key);
        const v = f.kind === 'ref' ? (raw ? byId.get(raw)?.name ?? '' : '') : raw;
        if (v) out.push(`- **${f.label}:** ${v}`);
      }
      for (const cf of e.customFields) if (cf.label || cf.value) out.push(`- **${cf.label}:** ${cf.value}`);
      if (e.type === 'map') {
        const pins = e.elements.filter((x) => x.kind === 'pin');
        if (pins.length) out.push(`- **Pins:** ${pins.map((p) => (p.kind === 'pin' && p.entityId ? byId.get(p.entityId)?.name : p.kind === 'pin' ? p.text : '') || 'pin').join(', ')}`);
      }
      if (e.type === 'familyTree' && e.members.length) {
        const gens = computeGenerations(e);
        const names = new Map(e.members.map((m) => [m.id, m.name]));
        out.push('', '**Lineage**', '');
        for (const m of [...e.members].sort((a, b) => (gens.get(a.id) ?? 0) - (gens.get(b.id) ?? 0))) {
          const parents = e.links.filter((l) => l.kind === 'parent' && l.to === m.id).map((l) => names.get(l.from));
          const spouses = e.links
            .filter((l) => l.kind === 'spouse' && (l.from === m.id || l.to === m.id))
            .map((l) => names.get(l.from === m.id ? l.to : l.from));
          const dates = m.born || m.died ? ` (${m.born || '?'}–${m.died || ''})` : '';
          out.push(
            `- Gen ${(gens.get(m.id) ?? 0) + 1}: **${m.name}**${dates}` +
              (parents.length ? ` — child of ${parents.join(' & ')}` : '') +
              (spouses.length ? ` — married to ${spouses.join(', ')}` : ''),
          );
        }
      }
      const rels = world.edges.filter((r) => r.source === e.id);
      if (rels.length) {
        out.push('', '**Relationships**', '');
        for (const r of rels) out.push(`- ${relationDisplayLabel(r.data)} → ${byId.get(r.target)?.name ?? 'unknown'}`);
      }
      const body = htmlToMarkdown(e.body);
      if (body) out.push('', body);
      out.push('');
    }
  }
  log.export({ format: 'markdown', entityCount: world.nodes.length, outcome: 'success' });
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

/* ------------------------------------------------------------------ */
/* PNG                                                                 */
/* ------------------------------------------------------------------ */

export async function toPng(
  nodes: Parameters<typeof import('@xyflow/react').getNodesBounds>[0],
  entityCount: number,
): Promise<string> {
  try {
    const [{ toPng: htmlToPng }, { getNodesBounds, getViewportForBounds }] = await Promise.all([
      import('html-to-image'),
      import('@xyflow/react'),
    ]);
    const el = document.querySelector<HTMLElement>('.react-flow__viewport');
    if (!el) throw new Error('canvas not mounted');
    const bounds = getNodesBounds(nodes);
    const width = Math.min(4096, Math.max(800, Math.ceil(bounds.width + 160)));
    const height = Math.min(4096, Math.max(600, Math.ceil(bounds.height + 160)));
    const vp = getViewportForBounds(bounds, width, height, 0.2, 2, 0.08);
    const url = await htmlToPng(el, {
      backgroundColor: '#0b0d12',
      width,
      height,
      style: { width: `${width}px`, height: `${height}px`, transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})` },
    });
    log.export({ format: 'png', entityCount, outcome: 'success' });
    return url;
  } catch (err) {
    log.export({ format: 'png', entityCount, outcome: 'failure', error: String(err) });
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Browser download helper                                             */
/* ------------------------------------------------------------------ */

export function downloadFile(filename: string, data: string, mime: string) {
  const href = data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (!data.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'world';
}
