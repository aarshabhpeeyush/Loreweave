'use client';
import { useRef } from 'react';
import { ImagePlus, RotateCcw } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label, Select } from '@/components/ui/input';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { putImage } from '@/lib/persistence/localStore';
import { BACKDROP_PRESETS, FONT_STACKS, THEME_PRESETS, backdropCss } from '@/lib/theme';
import { EDGE_STYLES, ENTITY_META, ENTITY_TYPES, PATTERNS, type BoardTheme } from '@/lib/schemas/entities';
import { TYPE_ICONS } from '@/components/nodes/typeIcons';
import { cn } from '@/lib/utils';

const PATTERN_LABEL: Record<BoardTheme['pattern'], string> = { dots: 'Dots', lines: 'Grid lines', cross: 'Crosses', none: 'None' };
const EDGE_LABEL: Record<BoardTheme['edgeStyle'], string> = { curved: 'Curved', straight: 'Straight', step: 'Right-angled' };

/** Per-world board styling: backdrop, pattern, accent, fonts, card style and per-type colours. */
export function ThemePanel() {
  const open = useCanvasStore((s) => s.themePanelOpen);
  const setOpen = useCanvasStore((s) => s.openThemePanel);
  const theme = useCanvasStore((s) => s.theme);
  const setTheme = useCanvasStore((s) => s.setTheme);
  const worldId = useCanvasStore((s) => s.worldId);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {open ? (
        <DialogContent title="Board style" description="Make this world's whiteboard look the way you want. Changes apply instantly." className="max-h-[88vh] max-w-2xl overflow-y-auto" data-testid="theme-panel">
          <section>
            <Label>Quick looks</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {THEME_PRESETS.map((p) => {
                const preview = { ...theme, ...p.theme } as BoardTheme;
                return (
                  <button
                    key={p.label}
                    onClick={() => setTheme(p.theme)}
                    className="group overflow-hidden rounded-lg border border-ink-600 text-left hover:border-accent"
                    data-testid={`preset-${p.label}`}
                  >
                    <div className="relative h-14" style={{ background: backdropCss(preview) }}>
                      <span className="absolute bottom-1.5 left-1.5 h-2.5 w-8 rounded-full" style={{ background: preview.accent }} />
                    </div>
                    <div className="px-2 py-1 text-xs text-ink-200" style={{ fontFamily: FONT_STACKS[preview.font].stack }}>
                      {p.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Backdrop</Label>
              <div className="grid grid-cols-5 gap-1.5">
                {(Object.keys(BACKDROP_PRESETS) as (keyof typeof BACKDROP_PRESETS)[]).map((b) => (
                  <button
                    key={b}
                    title={BACKDROP_PRESETS[b].label}
                    aria-label={BACKDROP_PRESETS[b].label}
                    aria-pressed={theme.backdrop === b}
                    onClick={() => setTheme({ backdrop: b })}
                    className={cn('h-9 rounded-md border', theme.backdrop === b ? 'border-accent ring-2 ring-accent/60' : 'border-ink-600')}
                    style={{ background: BACKDROP_PRESETS[b].css }}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-ink-300">
                  <input
                    type="color"
                    value={theme.backdropColor}
                    onChange={(e) => setTheme({ backdrop: 'color', backdropColor: e.target.value })}
                    className="h-7 w-9 rounded"
                    aria-label="Solid backdrop colour"
                  />
                  Solid colour
                </label>
                <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                  <ImagePlus className="h-3.5 w-3.5" /> Use my own image
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f || !worldId) return;
                    const id = await putImage(worldId, f);
                    setTheme({ backdrop: 'image', backdropImageId: id });
                  }}
                />
              </div>
              {theme.backdrop === 'image' ? (
                <div className="mt-2">
                  <Label htmlFor="dim">Darken image ({Math.round(theme.backdropDim * 100)}%)</Label>
                  <input id="dim" type="range" min={0} max={0.9} step={0.05} value={theme.backdropDim} onChange={(e) => setTheme({ backdropDim: Number(e.target.value) })} className="w-full" />
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              <div className="flex items-end gap-3">
                <div>
                  <Label htmlFor="accent">Accent</Label>
                  <input id="accent" type="color" value={theme.accent} onChange={(e) => setTheme({ accent: e.target.value })} className="h-8 w-14 rounded" />
                </div>
                <div className="flex-1">
                  <Label htmlFor="pattern">Grid</Label>
                  <div className="flex gap-1">
                    <Select id="pattern" value={theme.pattern} onChange={(e) => setTheme({ pattern: e.target.value as BoardTheme['pattern'] })}>
                      {PATTERNS.map((p) => (
                        <option key={p} value={p}>
                          {PATTERN_LABEL[p]}
                        </option>
                      ))}
                    </Select>
                    <input type="color" aria-label="Grid colour" value={theme.patternColor} onChange={(e) => setTheme({ patternColor: e.target.value })} className="h-8 w-10 shrink-0 rounded" />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="font">Title font</Label>
                  <Select id="font" value={theme.font} onChange={(e) => setTheme({ font: e.target.value as BoardTheme['font'] })}>
                    {(Object.keys(FONT_STACKS) as BoardTheme['font'][]).map((f) => (
                      <option key={f} value={f}>
                        {FONT_STACKS[f].label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="edges">Lines</Label>
                  <Select id="edges" value={theme.edgeStyle} onChange={(e) => setTheme({ edgeStyle: e.target.value as BoardTheme['edgeStyle'] })}>
                    {EDGE_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {EDGE_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <Label>Cards</Label>
                <div className="flex gap-1">
                  {(['solid', 'glass'] as const).map((c) => (
                    <Button key={c} size="sm" variant={theme.cardStyle === c ? 'default' : 'outline'} onClick={() => setTheme({ cardStyle: c })}>
                      {c === 'solid' ? 'Solid' : 'Frosted glass'}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="mt-5">
            <div className="mb-1 flex items-center justify-between">
              <Label className="mb-0">Colours for each node type</Label>
              <Button size="sm" variant="ghost" onClick={() => setTheme({ typeColors: {} })}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ENTITY_TYPES.map((t) => {
                const Icon = TYPE_ICONS[t];
                const value = theme.typeColors[t] || ENTITY_META[t].color;
                return (
                  <label key={t} className="flex items-center gap-2 rounded-md border border-ink-700 px-2 py-1 text-xs text-ink-200">
                    <input
                      type="color"
                      value={value}
                      onChange={(e) => setTheme({ typeColors: { ...theme.typeColors, [t]: e.target.value } })}
                      className="h-6 w-7 shrink-0 rounded"
                      aria-label={`${ENTITY_META[t].label} colour`}
                    />
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: value }} />
                    <span className="truncate">{ENTITY_META[t].label}</span>
                  </label>
                );
              })}
            </div>
          </section>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
