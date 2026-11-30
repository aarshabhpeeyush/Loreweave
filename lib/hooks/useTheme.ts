'use client';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { typeColor } from '@/lib/theme';
import type { EntityType } from '@/lib/schemas/entities';

/** Colour for an entity type, honouring the board's per-type overrides. */
export function useTypeColor(type: EntityType): string {
  return useCanvasStore((s) => typeColor(s.theme, type));
}
