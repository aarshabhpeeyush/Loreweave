/** Board theme presets and helpers (turn a BoardTheme into CSS). */
import type { CSSProperties } from 'react';
import { DEFAULT_THEME, ENTITY_META, type BoardTheme, type EntityType } from '@/lib/schemas/entities';

export interface BackdropPreset {
  label: string;
  css: string;
  /** Rough lightness, so the UI can pick a readable pattern colour. */
  light?: boolean;
}

export const BACKDROP_PRESETS: Record<Exclude<BoardTheme['backdrop'], 'color' | 'image'>, BackdropPreset> = {
  midnight: { label: 'Midnight', css: '#0b0d12' },
  slate: { label: 'Slate', css: 'linear-gradient(160deg, #1b2030 0%, #10131b 100%)' },
  parchment: {
    label: 'Parchment',
    light: true,
    css: 'radial-gradient(ellipse at center, #efe2c2 0%, #dcc69a 70%, #b99a64 100%)',
  },
  starfield: {
    label: 'Starfield',
    css: [
      'radial-gradient(1px 1px at 20% 30%, #ffffffcc 50%, transparent 51%)',
      'radial-gradient(1px 1px at 70% 80%, #ffffffaa 50%, transparent 51%)',
      'radial-gradient(1.5px 1.5px at 40% 60%, #cfe0ffcc 50%, transparent 51%)',
      'radial-gradient(1px 1px at 85% 15%, #ffffff99 50%, transparent 51%)',
      'radial-gradient(ellipse at 30% 20%, #2a1f5a 0%, transparent 55%)',
      'radial-gradient(ellipse at 80% 90%, #10305a 0%, transparent 50%)',
      '#05060c',
    ].join(', '),
  },
  ocean: { label: 'Deep ocean', css: 'linear-gradient(180deg, #0b3550 0%, #06192a 100%)' },
  forest: { label: 'Forest', css: 'radial-gradient(ellipse at 30% 10%, #2f4a2a 0%, #13201a 60%, #0a120d 100%)' },
  ember: { label: 'Ember', css: 'radial-gradient(ellipse at 50% 110%, #6a2410 0%, #2a120c 50%, #100806 100%)' },
  arcane: { label: 'Arcane', css: 'radial-gradient(ellipse at 70% 20%, #4a2470 0%, #1c1030 55%, #0c0716 100%)' },
  sakura: {
    label: 'Sakura dusk',
    css: 'linear-gradient(170deg, #3a1f33 0%, #24172b 45%, #121019 100%)',
  },
};

export const FONT_STACKS: Record<BoardTheme['font'], { label: string; stack: string }> = {
  serif: { label: 'Classic serif', stack: 'Georgia, Cambria, "Times New Roman", serif' },
  storybook: { label: 'Storybook', stack: '"Palatino Linotype", "Book Antiqua", Palatino, serif' },
  sans: { label: 'Clean sans', stack: 'ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif' },
  rounded: { label: 'Rounded', stack: '"Trebuchet MS", "Segoe UI", ui-rounded, sans-serif' },
  handwritten: { label: 'Handwritten', stack: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' },
  mono: { label: 'Typewriter', stack: '"Courier New", Consolas, ui-monospace, monospace' },
};

export interface ThemePreset {
  label: string;
  theme: Partial<BoardTheme>;
}

/** One-click looks. Each only sets style keys; type colours are kept unless the preset sets them. */
export const THEME_PRESETS: ThemePreset[] = [
  { label: 'Midnight', theme: { backdrop: 'midnight', pattern: 'dots', patternColor: '#2a3040', accent: '#c9a45c', cardStyle: 'solid', font: 'serif' } },
  { label: 'Old parchment', theme: { backdrop: 'parchment', pattern: 'lines', patternColor: '#b8975f', accent: '#8a3b12', cardStyle: 'solid', font: 'storybook' } },
  { label: 'Starfield', theme: { backdrop: 'starfield', pattern: 'none', patternColor: '#2a3040', accent: '#8fb8ff', cardStyle: 'glass', font: 'sans' } },
  { label: 'Deep ocean', theme: { backdrop: 'ocean', pattern: 'dots', patternColor: '#1d5270', accent: '#50c4d0', cardStyle: 'glass', font: 'serif' } },
  { label: 'Enchanted forest', theme: { backdrop: 'forest', pattern: 'cross', patternColor: '#2d4a2c', accent: '#9bd46a', cardStyle: 'glass', font: 'storybook' } },
  { label: 'Ember', theme: { backdrop: 'ember', pattern: 'dots', patternColor: '#4a2014', accent: '#f08040', cardStyle: 'solid', font: 'serif' } },
  { label: 'Arcane', theme: { backdrop: 'arcane', pattern: 'dots', patternColor: '#3c2460', accent: '#c58cff', cardStyle: 'glass', font: 'storybook' } },
  { label: 'Sakura', theme: { backdrop: 'sakura', pattern: 'dots', patternColor: '#4a2a40', accent: '#f4a6c8', cardStyle: 'glass', font: 'handwritten' } },
];

export function hexToRgbTriplet(hex: string): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return '201 164 92';
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function lighten(hex: string, amount = 0.35): string {
  const [r, g, b] = hexToRgbTriplet(hex).split(' ').map(Number);
  const l = (c: number) => Math.round(c + (255 - c) * amount);
  return `${l(r)} ${l(g)} ${l(b)}`;
}

/** CSS custom properties that re-skin the workspace (accent, display font). */
export function themeVars(theme: BoardTheme): CSSProperties {
  return {
    ['--accent-rgb' as string]: hexToRgbTriplet(theme.accent),
    ['--accent-soft-rgb' as string]: lighten(theme.accent),
    ['--display-font' as string]: FONT_STACKS[theme.font].stack,
  };
}

export function backdropCss(theme: BoardTheme): string {
  if (theme.backdrop === 'color') return theme.backdropColor;
  if (theme.backdrop === 'image') return theme.backdropColor;
  return BACKDROP_PRESETS[theme.backdrop].css;
}

export function typeColor(theme: BoardTheme | undefined, type: EntityType): string {
  return theme?.typeColors?.[type] || ENTITY_META[type].color;
}

export { DEFAULT_THEME };
