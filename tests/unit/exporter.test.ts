import { describe, expect, it } from 'vitest';
import { ImportError, htmlToMarkdown, parseJson, toJson, toMarkdown } from '@/lib/export/exporter';
import { buildSampleWorld } from '@/lib/sampleWorld';
import type { AssetRecord } from '@/lib/schemas/entities';

describe('JSON export/import', () => {
  it('round-trips a world with full fidelity', () => {
    const world = buildSampleWorld();
    const assets: AssetRecord[] = [
      { id: 'a_1', worldId: world.id, name: 'map.png', mime: 'image/png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=', createdAt: 1 },
    ];
    world.nodes[0].data.imageId = 'a_1';
    const bundle = parseJson(toJson(world, assets));
    expect(bundle.world).toEqual(world);
    expect(bundle.assets).toEqual(assets);
    // and again: export(import(export(x))) is stable
    expect(parseJson(toJson(bundle.world, bundle.assets)).world).toEqual(world);
  });

  it('covers every node type in the sample world', () => {
    const types = new Set(buildSampleWorld().nodes.map((n) => n.type));
    expect(types.size).toBe(12);
  });

  it('rejects invalid files with a friendly error', () => {
    expect(() => parseJson('nope')).toThrow(ImportError);
    expect(() => parseJson('{"format":"other"}')).toThrow(/Not a Loreweave world file/);
  });
});

describe('Markdown export', () => {
  it('includes entities, fields, lineage and relationships', () => {
    const md = toMarkdown(buildSampleWorld());
    expect(md).toContain('# The Shattered Isles');
    expect(md).toContain('## Characters');
    expect(md).toContain('### Isolde Marrow');
    expect(md).toContain('- **Role:** Tide Queen');
    expect(md).toContain('**Lineage**');
    expect(md).toContain('leads → The Tide Court');
    expect(md).toContain('Isolde bargained her dreams');
  });

  it('converts basic rich text', () => {
    expect(htmlToMarkdown('<h2>Hi</h2><p><strong>a</strong> &amp; <em>b</em></p><ul><li><p>x</p></li></ul>')).toBe('#### Hi\n**a** & _b_\n\n- x');
  });
});
