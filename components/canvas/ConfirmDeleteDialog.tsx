'use client';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useCanvasStore } from '@/lib/store/canvasStore';

/** Confirmation step before entities (and their now-orphaned edges) are removed. */
export function ConfirmDeleteDialog() {
  const ids = useCanvasStore((s) => s.pendingDelete);
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const cancel = useCanvasStore((s) => s.cancelDelete);
  const confirm = useCanvasStore((s) => s.confirmDelete);

  const set = new Set(ids ?? []);
  const doomed = nodes.filter((n) => set.has(n.id));
  const edgeCount = edges.filter((e) => set.has(e.source) || set.has(e.target)).length;
  const title = doomed.length === 1 ? `Delete “${doomed[0].data.name || 'Untitled'}”?` : `Delete ${doomed.length} entities?`;

  return (
    <Dialog open={!!ids} onOpenChange={(o) => !o && cancel()}>
      {ids ? (
        <DialogContent
          title={title}
          description={
            edgeCount
              ? `This also removes ${edgeCount} connected relationship${edgeCount === 1 ? '' : 's'}. You can undo with Ctrl/⌘+Z.`
              : 'You can undo with Ctrl/⌘+Z.'
          }
        >
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={cancel}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirm} autoFocus data-testid="confirm-delete">
              Delete
            </Button>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
