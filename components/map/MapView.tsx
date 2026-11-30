'use client';
import { forwardRef, memo, useId, type ReactNode } from 'react';
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  type MapBrush,
  type MapElement,
  type MapPaper,
  type MapStamp,
  type MapTerrain,
} from '@/lib/schemas/entities';

/* ------------------------------------------------------------------ */
/* Style tables                                                        */
/* ------------------------------------------------------------------ */

export const PAPER_STYLE: Record<MapPaper, { label: string; base: string; water: string; ink: string }> = {
  ocean: { label: 'Ocean', base: '#2f6a8f', water: '#2f6a8f', ink: '#1c2a33' },
  parchment: { label: 'Parchment', base: '#e9dcb8', water: '#9cc3cf', ink: '#3b2f1e' },
  blank: { label: 'Blank', base: '#f4f1ea', water: '#a9cde0', ink: '#2b2b2b' },
  night: { label: 'Night', base: '#121a2c', water: '#1b2c4a', ink: '#c8d4ea' },
};

export const TERRAIN_STYLE: Record<MapTerrain, { label: string; fill: string; detail: string; edge: string }> = {
  land: { label: 'Land', fill: '#d9c9a0', detail: '#cdbb8e', edge: '#5a4a32' },
  grass: { label: 'Grassland', fill: '#a9c77a', detail: '#8fb062', edge: '#4d6034' },
  forest: { label: 'Forest', fill: '#5f8a4e', detail: '#3f6a35', edge: '#2f4a28' },
  desert: { label: 'Desert', fill: '#e6cc8a', detail: '#c9a65e', edge: '#8a6a32' },
  snow: { label: 'Snow / ice', fill: '#eef3f7', detail: '#c9d9e6', edge: '#7a93a8' },
  swamp: { label: 'Swamp', fill: '#7a8a52', detail: '#55633a', edge: '#3f4a2a' },
  mountains: { label: 'Highlands', fill: '#b3a48c', detail: '#857660', edge: '#5a4c3a' },
  water: { label: 'Lake / sea', fill: '#3a7ca5', detail: '#5b9cc5', edge: '#21506e' },
  lava: { label: 'Lava', fill: '#c2461f', detail: '#f09030', edge: '#5a1a0a' },
};

export const BRUSH_STYLE: Record<MapBrush, { label: string; color: string; width: number; dash?: string; cap?: 'round' | 'butt' }> = {
  coast: { label: 'Coastline', color: '#5a4a32', width: 4, cap: 'round' },
  river: { label: 'River', color: '#3a7ca5', width: 6, cap: 'round' },
  road: { label: 'Road', color: '#7a5c3a', width: 4, dash: '12 8', cap: 'round' },
  border: { label: 'Border', color: '#8a2b2b', width: 3, dash: '16 6 3 6', cap: 'butt' },
  wall: { label: 'Wall', color: '#55504a', width: 7, cap: 'butt' },
  pen: { label: 'Pen', color: '#2b2115', width: 3, cap: 'round' },
};

export const STAMP_LABEL: Record<MapStamp, string> = {
  mountain: 'Mountain',
  hills: 'Hills',
  tree: 'Tree',
  forest: 'Woods',
  city: 'City',
  capital: 'Capital',
  village: 'Village',
  castle: 'Castle',
  tower: 'Tower',
  temple: 'Temple',
  torii: 'Shrine gate',
  cave: 'Cave',
  port: 'Port',
  ship: 'Ship',
  ruins: 'Ruins',
  volcano: 'Volcano',
  danger: 'Danger',
  compass: 'Compass',
};

/** Smooth path through points using quadratic curves between midpoints. */
export function pathFrom(points: number[], closed = false): string {
  if (points.length < 4) return points.length === 2 ? `M${points[0]},${points[1]} l0.01,0` : '';
  const P = (i: number) => [points[i * 2], points[i * 2 + 1]];
  const n = points.length / 2;
  let d = `M${P(0)[0]},${P(0)[1]}`;
  for (let i = 1; i < n - 1; i++) {
    const [x, y] = P(i);
    const [nx, ny] = P(i + 1);
    d += ` Q${x},${y} ${(x + nx) / 2},${(y + ny) / 2}`;
  }
  const [lx, ly] = P(n - 1);
  d += ` L${lx},${ly}`;
  return closed ? `${d} Z` : d;
}

/* ------------------------------------------------------------------ */
/* Stamps                                                              */
/* ------------------------------------------------------------------ */

export function StampGlyph({ icon, ink = '#3b2f1e' }: { icon: MapStamp; ink?: string }) {
  const s = { stroke: ink, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (icon) {
    case 'mountain':
      return (
        <g {...s}>
          <path d="M-26,18 L-4,-20 L18,18 Z" fill="#b3a48c" />
          <path d="M-12,-6 L-4,-20 L4,-6 L0,-9 L-4,-4 L-8,-9 Z" fill="#f4f6f8" />
          <path d="M6,18 L18,-4 L30,18" fill="#a09079" />
        </g>
      );
    case 'hills':
      return (
        <g {...s} fill="#a9c77a">
          <path d="M-26,14 Q-14,-10 -2,14 Z" />
          <path d="M-6,14 Q8,-6 22,14 Z" />
        </g>
      );
    case 'tree':
      return (
        <g {...s}>
          <path d="M0,-22 L12,2 L4,2 L14,14 L-14,14 L-4,2 L-12,2 Z" fill="#4f7d43" />
          <path d="M0,14 L0,22" />
        </g>
      );
    case 'forest':
      return (
        <g {...s} fill="#4f7d43">
          <path d="M-14,-14 L-4,6 L-24,6 Z" />
          <path d="M8,-18 L20,6 L-4,6 Z" />
          <path d="M-4,-2 L8,20 L-16,20 Z" fill="#5f8a4e" />
        </g>
      );
    case 'city':
      return (
        <g {...s} fill="#e8dcc0">
          <rect x="-20" y="-6" width="12" height="20" />
          <rect x="-6" y="-16" width="12" height="30" />
          <rect x="8" y="-2" width="12" height="16" />
          <path d="M-6,-16 L0,-24 L6,-16" fill="#a0503a" />
        </g>
      );
    case 'capital':
      return (
        <g {...s}>
          <circle r="16" fill="#e8dcc0" />
          <path d="M0,-11 L3,-3 L11,-3 L5,2 L7,10 L0,5 L-7,10 L-5,2 L-11,-3 L-3,-3 Z" fill="#c9a45c" />
        </g>
      );
    case 'village':
      return (
        <g {...s}>
          <rect x="-12" y="-2" width="24" height="14" fill="#e8dcc0" />
          <path d="M-16,-2 L0,-16 L16,-2 Z" fill="#a0503a" />
        </g>
      );
    case 'castle':
      return (
        <g {...s} fill="#cfc6b4">
          <path d="M-22,16 L-22,-14 L-16,-14 L-16,-8 L-10,-8 L-10,-14 L-4,-14 L-4,-2 L4,-2 L4,-14 L10,-14 L10,-8 L16,-8 L16,-14 L22,-14 L22,16 Z" />
          <path d="M-4,16 L-4,6 Q0,0 4,6 L4,16" fill="#3b2f1e" />
        </g>
      );
    case 'tower':
      return (
        <g {...s}>
          <rect x="-7" y="-14" width="14" height="32" fill="#cfc6b4" />
          <path d="M-10,-14 L0,-28 L10,-14 Z" fill="#5b4a8a" />
        </g>
      );
    case 'temple':
      return (
        <g {...s}>
          <path d="M-24,-6 Q0,-24 24,-6 Z" fill="#7a3b2a" />
          <rect x="-16" y="-6" width="32" height="20" fill="#e8dcc0" />
          <path d="M-20,14 L20,14" />
        </g>
      );
    case 'torii':
      return (
        <g {...s} stroke="#7a1f14" strokeWidth={3} fill="none">
          <path d="M-24,-16 Q0,-22 24,-16" strokeWidth={5} stroke="#c0392b" />
          <path d="M-18,-8 L18,-8" stroke="#c0392b" />
          <path d="M-12,-14 L-14,20 M12,-14 L14,20" stroke="#c0392b" strokeWidth={4} />
        </g>
      );
    case 'cave':
      return (
        <g {...s}>
          <path d="M-22,14 Q-20,-18 0,-18 Q20,-18 22,14 Z" fill="#9a8a72" />
          <path d="M-9,14 Q-8,-4 0,-4 Q8,-4 9,14 Z" fill="#2a2018" />
        </g>
      );
    case 'port':
      return (
        <g {...s} fill="none" strokeWidth={3}>
          <circle cy="-14" r="4" />
          <path d="M0,-10 L0,16 M-10,-4 L10,-4 M-16,6 Q0,24 16,6" />
        </g>
      );
    case 'ship':
      return (
        <g {...s}>
          <path d="M-20,6 L20,6 L12,16 L-12,16 Z" fill="#7a5c3a" />
          <path d="M0,6 L0,-20" />
          <path d="M2,-18 L16,0 L2,0 Z" fill="#f4efe2" />
        </g>
      );
    case 'ruins':
      return (
        <g {...s} fill="#cfc6b4">
          <rect x="-18" y="-10" width="7" height="24" />
          <path d="M-4,14 L-4,-2 L3,-6 L3,14 Z" />
          <rect x="10" y="2" width="7" height="12" />
          <path d="M-22,14 L22,14" />
        </g>
      );
    case 'volcano':
      return (
        <g {...s}>
          <path d="M-26,18 L-8,-12 L8,-12 L26,18 Z" fill="#6a5a4a" />
          <path d="M-8,-12 Q0,-4 8,-12" fill="#e05a20" />
          <path d="M-2,-14 Q-6,-24 0,-30 M4,-14 Q8,-22 4,-28" fill="none" stroke="#888" />
        </g>
      );
    case 'danger':
      return (
        <g {...s}>
          <circle r="16" fill="#e8dcc0" />
          <circle cx="-5" cy="-3" r="3.5" fill={ink} />
          <circle cx="5" cy="-3" r="3.5" fill={ink} />
          <path d="M-6,8 L6,8 M-3,8 L-3,11 M3,8 L3,11" />
        </g>
      );
    case 'compass':
      return (
        <g {...s}>
          <circle r="22" fill="#f4efe2" />
          <path d="M0,-30 L5,0 L0,30 L-5,0 Z" fill="#8a2b2b" />
          <path d="M-30,0 L0,5 L30,0 L0,-5 Z" fill="#3b2f1e" />
          <text y="-34" textAnchor="middle" fontSize="12" fill={ink} stroke="none" fontWeight="bold">
            N
          </text>
        </g>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Map view                                                            */
/* ------------------------------------------------------------------ */

export interface MapViewProps {
  paper: MapPaper;
  elements: MapElement[];
  className?: string;
  /** viewBox override (editor zoom/pan). */
  viewBox?: string;
  selectedId?: string | null;
  /** Name for a pin's linked entity. */
  entityName?: (id: string) => string | undefined;
  /** Make pins links (wiki view). */
  pinHref?: (entityId: string) => string | null;
  children?: ReactNode;
  onPointerDown?: React.PointerEventHandler<SVGSVGElement>;
  onPointerMove?: React.PointerEventHandler<SVGSVGElement>;
  onPointerUp?: React.PointerEventHandler<SVGSVGElement>;
  onWheel?: React.WheelEventHandler<SVGSVGElement>;
  style?: React.CSSProperties;
}

export const MapView = memo(
  forwardRef<SVGSVGElement, MapViewProps>(function MapView(
    { paper, elements, className, viewBox, selectedId, entityName, pinHref, children, style, ...handlers },
    ref,
  ) {
    const uid = useId().replace(/:/g, '');
    const P = PAPER_STYLE[paper];
    const pat = (t: MapTerrain) => `${uid}-${t}`;

    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox ?? `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className={className}
        style={style}
        role="img"
        aria-label="Map"
        {...handlers}
      >
        <defs>
          <radialGradient id={`${uid}-vignette`} cx="50%" cy="50%" r="75%">
            <stop offset="60%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity={paper === 'parchment' ? 0.28 : 0.35} />
          </radialGradient>
          <pattern id={`${uid}-waves`} width="80" height="40" patternUnits="userSpaceOnUse">
            <path d="M5,20 q10,-8 20,0 t20,0" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="2" />
          </pattern>
          {(Object.keys(TERRAIN_STYLE) as MapTerrain[]).map((t) => {
            const st = TERRAIN_STYLE[t];
            return (
              <pattern key={t} id={pat(t)} width="28" height="28" patternUnits="userSpaceOnUse">
                <rect width="28" height="28" fill={st.fill} />
                {t === 'forest' ? (
                  <>
                    <circle cx="7" cy="8" r="5" fill={st.detail} />
                    <circle cx="21" cy="20" r="5" fill={st.detail} />
                  </>
                ) : t === 'grass' ? (
                  <path d="M6,12 l2,-5 l2,5 M18,24 l2,-5 l2,5" stroke={st.detail} strokeWidth="1.5" fill="none" />
                ) : t === 'desert' ? (
                  <>
                    <circle cx="6" cy="6" r="1.4" fill={st.detail} />
                    <circle cx="20" cy="16" r="1.4" fill={st.detail} />
                    <path d="M2,24 q6,-4 12,0" stroke={st.detail} fill="none" />
                  </>
                ) : t === 'snow' ? (
                  <circle cx="14" cy="14" r="1.6" fill={st.detail} />
                ) : t === 'swamp' ? (
                  <path d="M3,8 h8 M15,20 h9 M6,16 l0,-4 M19,26 l0,-4" stroke={st.detail} strokeWidth="1.5" />
                ) : t === 'mountains' ? (
                  <path d="M4,20 l5,-9 l5,9 M15,10 l5,-8 l5,8" stroke={st.detail} strokeWidth="1.6" fill="none" />
                ) : t === 'water' ? (
                  <path d="M4,14 q5,-4 10,0 t10,0" stroke={st.detail} strokeWidth="1.5" fill="none" />
                ) : t === 'lava' ? (
                  <path d="M2,6 q8,8 14,2 t12,10" stroke={st.detail} strokeWidth="2" fill="none" />
                ) : null}
              </pattern>
            );
          })}
        </defs>

        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={P.base} />
        {paper === 'ocean' || paper === 'night' ? <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={`url(#${uid}-waves)`} /> : null}

        {elements.map((el) => {
          const selected = el.id === selectedId;
          switch (el.kind) {
            case 'area': {
              const st = TERRAIN_STYLE[el.terrain];
              return (
                <path
                  key={el.id}
                  data-el={el.id}
                  d={pathFrom(el.points, true)}
                  fill={`url(#${pat(el.terrain)})`}
                  stroke={selected ? '#e0a020' : st.edge}
                  strokeWidth={selected ? 5 : 3}
                  strokeDasharray={selected ? '10 6' : undefined}
                  strokeLinejoin="round"
                />
              );
            }
            case 'stroke': {
              const st = BRUSH_STYLE[el.brush];
              return (
                <path
                  key={el.id}
                  data-el={el.id}
                  d={pathFrom(el.points)}
                  fill="none"
                  stroke={selected ? '#e0a020' : el.color}
                  strokeWidth={el.width}
                  strokeDasharray={st.dash}
                  strokeLinecap={st.cap ?? 'round'}
                  strokeLinejoin="round"
                  style={{ pointerEvents: 'stroke' }}
                />
              );
            }
            case 'stamp':
              return (
                <g key={el.id} data-el={el.id} transform={`translate(${el.x},${el.y}) scale(${el.size})`}>
                  {selected ? <rect x="-34" y="-34" width="68" height="68" fill="none" stroke="#e0a020" strokeDasharray="6 4" strokeWidth={2} /> : null}
                  <rect x="-30" y="-30" width="60" height="60" fill="transparent" />
                  <StampGlyph icon={el.icon} ink={P.ink} />
                </g>
              );
            case 'label':
              return (
                <text
                  key={el.id}
                  data-el={el.id}
                  x={el.x}
                  y={el.y}
                  fontSize={el.size}
                  fill={el.color}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontFamily='Georgia, "Palatino Linotype", serif'
                  fontStyle="italic"
                  letterSpacing={el.size > 36 ? 4 : 1}
                  stroke={paper === 'night' || paper === 'ocean' ? '#00000066' : '#f4efe2'}
                  strokeWidth={4}
                  paintOrder="stroke"
                  textDecoration={selected ? 'underline' : undefined}
                  style={{ userSelect: 'none' }}
                >
                  {el.text}
                </text>
              );
            case 'pin': {
              const name = (el.entityId && entityName?.(el.entityId)) || el.text || 'Pin';
              const href = el.entityId && pinHref ? pinHref(el.entityId) : null;
              const body = (
                <g data-el={el.id} transform={`translate(${el.x},${el.y})`}>
                  <path d="M0,0 C-10,-14 -14,-22 -14,-30 A14,14 0 1 1 14,-30 C14,-22 10,-14 0,0 Z" fill={selected ? '#e0a020' : '#c0392b'} stroke="#3b1a14" strokeWidth={2} />
                  <circle cy="-30" r="5" fill="#fff" />
                  <text
                    y="18"
                    textAnchor="middle"
                    fontSize="22"
                    fontFamily="Georgia, serif"
                    fill={P.ink}
                    stroke={paper === 'night' || paper === 'ocean' ? '#000000aa' : '#f4efe2'}
                    strokeWidth={4}
                    paintOrder="stroke"
                    style={{ fill: paper === 'night' || paper === 'ocean' ? '#f4efe2' : P.ink }}
                  >
                    {name}
                  </text>
                </g>
              );
              return href ? (
                <a key={el.id} href={href}>
                  {body}
                </a>
              ) : (
                <g key={el.id}>{body}</g>
              );
            }
          }
        })}
        {children}
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={`url(#${uid}-vignette)`} pointerEvents="none" />
      </svg>
    );
  }),
);
