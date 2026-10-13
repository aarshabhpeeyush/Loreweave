/** Pure integrity check for stored / uploaded world documents (safe on server and client). */
import { WorldDocSchema, type WorldDoc } from '@/lib/schemas/entities';
import { validateFamilyTree } from '@/lib/familyTree';
import type { IntegrityResult } from '@/lib/logger';

export interface IntegrityReport {
  doc: WorldDoc | null;
  result: IntegrityResult;
  issues: string[];
}

/** Validate a stored document and repair what can be repaired safely. */
export function checkIntegrity(raw: unknown): IntegrityReport {
  const parsed = WorldDocSchema.safeParse(raw);
  if (!parsed.success) {
    return { doc: null, result: 'failed', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  }
  const doc = parsed.data;
  const issues: string[] = [];

  const seen = new Set<string>();
  const nodes = doc.nodes.filter((n) => {
    if (seen.has(n.id)) {
      issues.push(`duplicate node ${n.id} dropped`);
      return false;
    }
    seen.add(n.id);
    return true;
  });
  const edgeIds = new Set<string>();
  const edges = doc.edges.filter((e) => {
    if (!seen.has(e.source) || !seen.has(e.target)) {
      issues.push(`orphaned edge ${e.id} dropped`);
      return false;
    }
    if (edgeIds.has(e.id)) {
      issues.push(`duplicate edge ${e.id} dropped`);
      return false;
    }
    edgeIds.add(e.id);
    return true;
  });
  for (const n of nodes) {
    if (n.data.type === 'familyTree') {
      const problems = validateFamilyTree(n.data);
      if (problems.length) issues.push(`family tree ${n.id}: ${problems.join(', ')}`);
    }
  }
  const repaired = nodes.length !== doc.nodes.length || edges.length !== doc.edges.length;
  return { doc: { ...doc, nodes, edges }, result: repaired ? 'repaired' : 'ok', issues };
}
