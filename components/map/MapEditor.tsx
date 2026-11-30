'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { nanoid } from 'nanoid';
import {
  Download,
  Eraser,
  Hand,
  MapPin,
  Minus,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  Shapes,
  Stamp,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import * as D from '@radix-ui/react-dialog';
import {
  MAP_BRUSHES,
  MAP_HEIGHT,
  MAP_PAPERS,
  MAP_STAMPS,
  MAP_TERRAINS,
  MAP_WIDTH,
  type Entity,
  type MapBrush,
  type MapElement,
  type MapEntity,
  type MapStamp,
  type MapTerrain,
} from '@/lib/schemas/entities';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { BRUSH_STYLE, MapView, PAPER_STYLE, STAMP_LABEL, StampGlyph, TERRAIN_STYLE, pathFrom } from './MapView';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { downloadFile, slugify } from '@/lib/export/exporter';
import { cn } from '@/lib/utils';

type Tool = 'select' | 'pan' | 'area' | 'stroke' | 'stamp' | 'label' | 'pin' | 'erase';

const TOOLS: { id: Tool; label: string; icon: typeof Hand }[] = [
  { id: 'select', label: 'Select & move', icon: MousePointer2 },
  { id: 'pan', label: 'Pan', icon: Hand },
  { id: 'area', label: 'Paint land', icon: Shapes },
  { id: 'stroke', label: 'Draw lines', icon: PenLine },
  { id: 'stamp', label: 'Stamps', icon: Stamp },
  { id: 'label', label: 'Text', icon: Type },
  { id: 'pin', label: 'Location pin', icon: MapPin },
  { id: 'erase', label: 'Eraser', icon: Eraser },
];

interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}
const FULL: View = { x: 0, y: 0, w: MAP_WIDTH, h: MAP_HEIGHT };

function moveElement(el: MapElement, dx: number, dy: number): MapElement {
  if (el.kind === 'area' || el.kind === 'stroke') {
    return { ...el, points: el.points.map((v, i) => Math.round(v + (i % 2 === 0 ? dx : dy))) };
  }
  return { ...el, x: Math.round(el.x + dx), y: Math.round(el.y + dy) };
}

function Editor({ map }: { map: MapEntity }) {
  const update = useCanvasStore((s) => s.updateEntity);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const places = useCanvasStore((s) => s.nodes.filter((n) => n.data.type === 'location' || n.data.type === 'world'));
  const names = useMemo(() => new Map(places.map((p) => [p.id, p.data.name])), [places]);

  const [tool, setTool] = useState<Tool>('area');
  const [terrain, setTerrain] = useState<MapTerrain>('land');
  const [brush, setBrush] = useState<MapBrush>('river');
  const [penColor, setPenColor] = useState('#2b2115');
  const [width, setWidth] = useState(6);
  const [stamp, setStamp] = useState<MapStamp>('mountain');
  const [stampSize, setStampSize] = useState(1);
  const [view, setView] = useState<View>(FULL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [elements, setElements] = useState<MapElement[]>(map.elements);
  const [drawing, setDrawing] = useState<number[] | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const elementsRef = useRef(elements);
  elementsRef.current = elements;
  const drag = useRef<{ mode: 'move' | 'pan' | 'erase' | 'draw'; last: { x: number; y: number }; client: { x: number; y: number }; moved: boolean } | null>(null);

  // Follow the store (undo/redo, other edits) when not mid-gesture.
  useEffect(() => {
    if (!drag.current) setElements(map.elements);
  }, [map.elements]);

  const commit = (next: MapElement[], coalesce = false) => {
    setElements(next);
    update(map.id, { elements: next } as Partial<Entity>, { coalesce });
  };

  const toMap = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.round(p.x), y: Math.round(p.y) };
  };
  const hitId = (target: EventTarget | null) => (target as Element | null)?.closest?.('[data-el]')?.getAttribute('data-el') ?? null;

  const zoomBy = (factor: number, center?: { x: number; y: number }) => {
    setView((v) => {
      const w = Math.min(MAP_WIDTH * 2, Math.max(200, v.w * factor));
      const h = (w / MAP_WIDTH) * MAP_HEIGHT;
      const c = center ?? { x: v.x + v.w / 2, y: v.y + v.h / 2 };
      return { x: c.x - ((c.x - v.x) / v.w) * w, y: c.y - ((c.y - v.y) / v.h) * h, w, h };
    });
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toMap(e);
    const hit = hitId(e.target);
    const panning = tool === 'pan' || e.button === 1;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    svgRef.current?.setPointerCapture(e.pointerId);

    if (panning) {
      drag.current = { mode: 'pan', last: p, client: { x: e.clientX, y: e.clientY }, moved: false };
      return;
    }
    switch (tool) {
      case 'select':
        setSelectedId(hit);
        if (hit) drag.current = { mode: 'move', last: p, client: { x: e.clientX, y: e.clientY }, moved: false };
        break;
      case 'erase':
        drag.current = { mode: 'erase', last: p, client: { x: e.clientX, y: e.clientY }, moved: false };
        if (hit) setElements((els) => els.filter((x) => x.id !== hit));
        break;
      case 'area':
      case 'stroke':
        drag.current = { mode: 'draw', last: p, client: { x: e.clientX, y: e.clientY }, moved: false };
        setDrawing([p.x, p.y]);
        break;
      case 'stamp':
        commit([...elements, { id: nanoid(8), kind: 'stamp', icon: stamp, x: p.x, y: p.y, size: stampSize }]);
        break;
      case 'label': {
        const id = nanoid(8);
        commit([...elements, { id, kind: 'label', text: 'New place', x: p.x, y: p.y, size: 28, color: PAPER_STYLE[map.paper].ink }]);
        setSelectedId(id);
        setTool('select');
        break;
      }
      case 'pin': {
        const id = nanoid(8);
        commit([...elements, { id, kind: 'pin', x: p.x, y: p.y, entityId: null, text: '' }]);
        setSelectedId(id);
        setTool('select');
        break;
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'pan') {
      const svg = svgRef.current!;
      const rect = svg.getBoundingClientRect();
      const scale = view.w / rect.width;
      const dx = (e.clientX - d.client.x) * scale;
      const dy = (e.clientY - d.client.y) * scale;
      d.client = { x: e.clientX, y: e.clientY };
      setView((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
      return;
    }
    const p = toMap(e);
    if (d.mode === 'draw') {
      const minStep = Math.max(2, (view.w / MAP_WIDTH) * 5);
      if (Math.hypot(p.x - d.last.x, p.y - d.last.y) >= minStep) {
        d.last = p;
        setDrawing((pts) => (pts ? [...pts, p.x, p.y] : pts));
      }
    } else if (d.mode === 'move' && selectedId) {
      const dx = p.x - d.last.x;
      const dy = p.y - d.last.y;
      if (dx || dy) {
        d.last = p;
        d.moved = true;
        setElements((els) => els.map((el) => (el.id === selectedId ? moveElement(el, dx, dy) : el)));
      }
    } else if (d.mode === 'erase') {
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const id = hitId(target);
      if (id) {
        d.moved = true;
        setElements((els) => els.filter((x) => x.id !== id));
      }
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.mode === 'draw' && drawing) {
      const pts = drawing;
      setDrawing(null);
      if (tool === 'area' && pts.length >= 6) {
        commit([...elements, { id: nanoid(8), kind: 'area', terrain, points: pts }]);
      } else if (tool === 'stroke' && pts.length >= 4) {
        const st = BRUSH_STYLE[brush];
        commit([...elements, { id: nanoid(8), kind: 'stroke', brush, color: brush === 'pen' ? penColor : st.color, width, points: pts }]);
      }
    } else if ((d.mode === 'move' && d.moved) || d.mode === 'erase') {
      // persist the whole gesture as one undo step
      update(map.id, { elements: elementsRef.current } as Partial<Entity>);
    }
  };

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    zoomBy(e.deltaY > 0 ? 1.15 : 1 / 1.15, toMap(e));
  };

  const selected = elements.find((el) => el.id === selectedId) ?? null;
  const patchSelected = (patch: Partial<MapElement>, coalesce = true) => {
    if (!selected) return;
    commit(
      elements.map((el) => (el.id === selected.id ? ({ ...el, ...patch } as MapElement) : el)),
      coalesce,
    );
  };
  const deleteSelected = () => {
    if (!selected) return;
    commit(elements.filter((el) => el.id !== selected.id));
    setSelectedId(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select');
      if (!typing && (e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const exportPng = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('viewBox', `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`);
    clone.setAttribute('width', String(MAP_WIDTH));
    clone.setAttribute('height', String(MAP_HEIGHT));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = MAP_WIDTH;
    canvas.height = MAP_HEIGHT;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    downloadFile(`${slugify(map.name)}-map.png`, canvas.toDataURL('image/png'), 'image/png');
  };

  const cursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : tool === 'erase' ? 'not-allowed' : 'crosshair';

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 md:flex-row">
      {/* tool rail */}
      <div className="flex shrink-0 flex-row gap-1 overflow-x-auto md:flex-col" role="toolbar" aria-label="Map tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-md border',
              tool === t.id ? 'border-accent bg-accent/20 text-accent' : 'border-ink-700 text-ink-300 hover:bg-ink-700',
            )}
            title={t.label}
            aria-label={t.label}
            aria-pressed={tool === t.id}
          >
            <t.icon className="h-4 w-4" />
          </button>
        ))}
        <div className="mx-1 h-px w-8 bg-ink-700 md:my-1" />
        <button onClick={undo} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-ink-700 text-ink-300 hover:bg-ink-700" aria-label="Undo">
          <Undo2 className="h-4 w-4" />
        </button>
        <button onClick={redo} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-ink-700 text-ink-300 hover:bg-ink-700" aria-label="Redo">
          <Redo2 className="h-4 w-4" />
        </button>
      </div>

      {/* drawing surface */}
      <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-lg border border-ink-700 bg-ink-950">
        <MapView
          ref={svgRef}
          paper={map.paper}
          elements={elements}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          selectedId={selectedId}
          entityName={(id) => names.get(id)}
          className="h-full w-full"
          style={{ touchAction: 'none', cursor }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onWheel={onWheel}
        >
          {drawing ? (
            tool === 'area' ? (
              <path d={pathFrom(drawing, true)} fill={TERRAIN_STYLE[terrain].fill} fillOpacity={0.7} stroke={TERRAIN_STYLE[terrain].edge} strokeWidth={3} strokeDasharray="8 6" />
            ) : (
              <path
                d={pathFrom(drawing)}
                fill="none"
                stroke={brush === 'pen' ? penColor : BRUSH_STYLE[brush].color}
                strokeWidth={width}
                strokeDasharray={BRUSH_STYLE[brush].dash}
                strokeLinecap="round"
              />
            )
          ) : null}
        </MapView>
        <div className="absolute bottom-2 right-2 flex gap-1">
          <Button size="icon" variant="secondary" onClick={() => zoomBy(1 / 1.3)} aria-label="Zoom in">
            <Plus className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="secondary" onClick={() => zoomBy(1.3)} aria-label="Zoom out">
            <Minus className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setView(FULL)}>
            Fit
          </Button>
        </div>
      </div>

      {/* options panel */}
      <aside className="w-full shrink-0 space-y-3 overflow-y-auto md:w-60" data-testid="map-options">
        <div>
          <Label htmlFor="map-paper">Paper</Label>
          <Select id="map-paper" value={map.paper} onChange={(e) => update(map.id, { paper: e.target.value } as Partial<Entity>)}>
            {MAP_PAPERS.map((p) => (
              <option key={p} value={p}>
                {PAPER_STYLE[p].label}
              </option>
            ))}
          </Select>
        </div>

        {tool === 'area' ? (
          <div>
            <Label>Terrain</Label>
            <div className="grid grid-cols-3 gap-1">
              {MAP_TERRAINS.map((t) => (
                <button
                  key={t}
                  onClick={() => setTerrain(t)}
                  className={cn('rounded border px-1 py-1.5 text-[10px] text-ink-200', terrain === t ? 'border-accent' : 'border-ink-700')}
                  aria-pressed={terrain === t}
                >
                  <span className="mx-auto mb-1 block h-4 w-8 rounded-sm border border-black/30" style={{ background: TERRAIN_STYLE[t].fill }} />
                  {TERRAIN_STYLE[t].label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-ink-500">Drag to paint a shape. Shapes close themselves when you let go.</p>
          </div>
        ) : null}

        {tool === 'stroke' ? (
          <div className="space-y-2">
            <Label>Line type</Label>
            <div className="grid grid-cols-2 gap-1">
              {MAP_BRUSHES.map((b) => (
                <button
                  key={b}
                  onClick={() => {
                    setBrush(b);
                    setWidth(BRUSH_STYLE[b].width);
                  }}
                  className={cn('flex items-center gap-1.5 rounded border px-2 py-1.5 text-[11px] text-ink-200', brush === b ? 'border-accent' : 'border-ink-700')}
                  aria-pressed={brush === b}
                >
                  <svg width="22" height="8">
                    <line x1="1" y1="4" x2="21" y2="4" stroke={BRUSH_STYLE[b].color} strokeWidth="3" strokeDasharray={BRUSH_STYLE[b].dash ? '4 2' : undefined} />
                  </svg>
                  {BRUSH_STYLE[b].label}
                </button>
              ))}
            </div>
            <div>
              <Label htmlFor="map-width">Thickness ({width})</Label>
              <input id="map-width" type="range" min={1} max={30} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-full accent-current" />
            </div>
            {brush === 'pen' ? (
              <div>
                <Label htmlFor="map-pen">Colour</Label>
                <input id="map-pen" type="color" value={penColor} onChange={(e) => setPenColor(e.target.value)} className="h-8 w-full rounded" />
              </div>
            ) : null}
          </div>
        ) : null}

        {tool === 'stamp' ? (
          <div className="space-y-2">
            <Label>Stamp</Label>
            <div className="grid grid-cols-4 gap-1">
              {MAP_STAMPS.map((s) => (
                <button
                  key={s}
                  onClick={() => setStamp(s)}
                  title={STAMP_LABEL[s]}
                  aria-label={STAMP_LABEL[s]}
                  aria-pressed={stamp === s}
                  className={cn('flex aspect-square items-center justify-center rounded border bg-[#e9dcb8]', stamp === s ? 'border-accent ring-1 ring-accent' : 'border-ink-700')}
                >
                  <svg viewBox="-34 -36 68 68" className="h-8 w-8">
                    <StampGlyph icon={s} />
                  </svg>
                </button>
              ))}
            </div>
            <div>
              <Label htmlFor="map-stamp-size">Size ({stampSize.toFixed(1)}×)</Label>
              <input id="map-stamp-size" type="range" min={0.4} max={3} step={0.1} value={stampSize} onChange={(e) => setStampSize(Number(e.target.value))} className="w-full" />
            </div>
          </div>
        ) : null}

        {tool === 'erase' ? <p className="text-xs text-ink-400">Tap or drag over anything to erase it. Undo brings it back.</p> : null}
        {tool === 'pan' ? <p className="text-xs text-ink-400">Drag to move around. Scroll or use + / − to zoom.</p> : null}
        {tool === 'label' || tool === 'pin' ? <p className="text-xs text-ink-400">Tap the map to place it, then edit it here.</p> : null}

        {selected ? (
          <div className="space-y-2 rounded-lg border border-ink-700 p-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Selected</div>
            {selected.kind === 'label' ? (
              <>
                <Input aria-label="Label text" value={selected.text} autoFocus onChange={(e) => patchSelected({ text: e.target.value })} />
                <Label htmlFor="lbl-size">Size ({selected.size})</Label>
                <input id="lbl-size" type="range" min={12} max={120} value={selected.size} onChange={(e) => patchSelected({ size: Number(e.target.value) })} className="w-full" />
                <input type="color" aria-label="Label colour" value={selected.color} onChange={(e) => patchSelected({ color: e.target.value })} className="h-8 w-full rounded" />
              </>
            ) : selected.kind === 'pin' ? (
              <>
                <Label htmlFor="pin-place">Linked location</Label>
                <Select id="pin-place" value={selected.entityId ?? ''} onChange={(e) => patchSelected({ entityId: e.target.value || null }, false)}>
                  <option value="">— none —</option>
                  {places.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.data.name}
                    </option>
                  ))}
                </Select>
                {!selected.entityId ? (
                  <Input aria-label="Pin name" placeholder="Pin name" value={selected.text} onChange={(e) => patchSelected({ text: e.target.value })} />
                ) : null}
              </>
            ) : selected.kind === 'stamp' ? (
              <>
                <Label htmlFor="st-size">Size ({selected.size.toFixed(1)}×)</Label>
                <input id="st-size" type="range" min={0.4} max={3} step={0.1} value={selected.size} onChange={(e) => patchSelected({ size: Number(e.target.value) })} className="w-full" />
              </>
            ) : selected.kind === 'area' ? (
              <Select aria-label="Terrain" value={selected.terrain} onChange={(e) => patchSelected({ terrain: e.target.value as MapTerrain }, false)}>
                {MAP_TERRAINS.map((t) => (
                  <option key={t} value={t}>
                    {TERRAIN_STYLE[t].label}
                  </option>
                ))}
              </Select>
            ) : (
              <>
                <Label htmlFor="sel-w">Thickness ({selected.width})</Label>
                <input id="sel-w" type="range" min={1} max={30} value={selected.width} onChange={(e) => patchSelected({ width: Number(e.target.value) })} className="w-full" />
              </>
            )}
            <Button size="sm" variant="danger" className="w-full" onClick={deleteSelected}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </div>
        ) : null}

        <Button size="sm" variant="outline" className="w-full" onClick={() => void exportPng()}>
          <Download className="h-3.5 w-3.5" /> Download as PNG
        </Button>
      </aside>
    </div>
  );
}

export function MapEditorDialog() {
  const mapId = useCanvasStore((s) => s.mapEditorId);
  const close = useCanvasStore((s) => s.openMapEditor);
  const rename = useCanvasStore((s) => s.updateEntity);
  const node = useCanvasStore((s) => s.nodes.find((n) => n.id === mapId));
  const map = node && node.data.type === 'map' ? node.data : null;

  return (
    <D.Root open={!!map} onOpenChange={(o) => !o && close(null)}>
      {map ? (
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <D.Content
            className="fixed inset-2 z-50 flex flex-col rounded-xl border border-ink-600 bg-ink-900 p-3 shadow-2xl focus:outline-none md:inset-6"
            onOpenAutoFocus={(e) => e.preventDefault()}
            data-testid="map-editor"
          >
            <div className="mb-2 flex items-center gap-2">
              <D.Title className="sr-only">Map editor</D.Title>
              <D.Description className="sr-only">Draw land, rivers, roads, stamps, labels and location pins.</D.Description>
              <Input
                aria-label="Map name"
                value={map.name}
                onChange={(e) => rename(map.id, { name: e.target.value }, { coalesce: true })}
                className="max-w-xs font-display text-base"
              />
              <span className="hidden text-xs text-ink-400 sm:inline">Changes save automatically</span>
              <D.Close asChild>
                <Button size="sm" className="ml-auto">
                  Done
                </Button>
              </D.Close>
            </div>
            <div className="min-h-0 flex-1">
              <Editor map={map} />
            </div>
          </D.Content>
        </D.Portal>
      ) : null}
    </D.Root>
  );
}
