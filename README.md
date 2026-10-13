# Loreweave

An open-source, **local-first, node-based worldbuilding canvas**. Lay out characters, places, magic systems, events, factions, items and family trees on an infinite whiteboard, wire them together with typed relationships, and read it all back as a linked wiki.

- **Works offline, no account.** Everything autosaves to your browser (IndexedDB) within about a second of each edit.
- **Card-rendered entities.** Characters, Magic Systems and Events render as cards with collapsed and expanded views.
- **Typed, labelled relationships.** Drag from any handle to another node. Each edge has an editable type (ally, rival, parent of, located in…) and a label.
- **Family trees with their own board.** Generations lay themselves out automatically. Self-parenting, ancestry cycles and third parents are rejected.
- **Wiki view.** Every entity also has a readable article page with links to related entries.
- **Undo/redo** (100 steps) covering create, delete, move, connect and field edits.
- **Export** to JSON (lossless, re-importable), Markdown, or PNG.
- **Optional cloud sync** via Supabase, strictly opt-in.

## Quick start

```bash
corepack enable        # once, provides pnpm
pnpm install
pnpm dev               # http://localhost:3000
```

Click **Open a sample world** on the home page to see every node type in action.

### Controls

| Action | How |
| --- | --- |
| Add an entity | Drag a type from the sidebar palette onto the canvas, or tap it |
| Connect | Drag from a node's handle to another node |
| Edit | Select a node or edge, then use the inspector on the right (bottom sheet on tablets) |
| Rename an edge inline | Double-click its label |
| Multi-select | Shift-drag a box, or Ctrl/⌘-click |
| Delete | <kbd>Delete</kbd> / <kbd>Backspace</kbd> (asks for confirmation; connected edges are removed too) |
| Undo / redo | <kbd>Ctrl/⌘+Z</kbd> / <kbd>Ctrl/⌘+Shift+Z</kbd> |
| Save now | <kbd>Ctrl/⌘+S</kbd> (autosave runs anyway) |

## Stack

TypeScript · Next.js 14 (App Router) · React 18 · React Flow (`@xyflow/react`) · Zustand · Tailwind CSS with shadcn-style components (Radix) · Dexie (IndexedDB) · Zod · TipTap · dagre · Fuse.js · optional Supabase + Prisma · Vitest + Playwright.

## Project layout

```
app/(canvas)/world/[worldId]/page.tsx       whiteboard workspace
app/(canvas)/world/[worldId]/wiki/...       wiki index + article views
app/api/worlds/[id]/route.ts                optional server CRUD (Prisma)
components/canvas/Board.tsx                 React Flow canvas
components/canvas/RelationEdge.tsx          typed, labelled edges
components/nodes/*                          node renderers (cards + compact)
components/cards/EntityCard.tsx             shared card shell
components/family/FamilyBoardDialog.tsx     a family tree's own board
components/sidebar/Sidebar.tsx              palette, search, filters, world tree
components/sidebar/EntityInspector.tsx      detail/edit panel
lib/schemas/entities.ts                     Zod schemas, the single source of truth
lib/store/canvasStore.ts                    nodes, edges, selection, undo/redo
lib/familyTree.ts                           lineage validation + auto-layout
lib/persistence/localStore.ts               Dexie storage + debounced autosave
lib/persistence/integrity.ts                load-time integrity check and repair
lib/persistence/sync.ts                     opt-in Supabase sync
lib/export/exporter.ts                      JSON / Markdown / PNG
lib/logger.ts                               structured logging
prisma/schema.prisma                        Worlds, Entities, Relations, Users, Assets
```

## Data and logging

- Worlds are stored as one validated `WorldDoc` per world. Images live in a separate asset table, scoped by world and downscaled to at most 1200 px.
- Every load runs an integrity check. Orphaned or duplicate edges are dropped and reported, and invalid family links are flagged.
- Structured log events: `entity.create|update|delete`, `edge.connect` (warns on rejected connections), `canvas.save|load`, `sync.push|pull`, `export`, and `error.boundary`. Inspect them in the browser console with `__loreweaveLogs()`.

## Optional: cloud sync (Supabase)

1. Create a Supabase project and run the SQL shown in **Settings → Cloud sync** (also in `lib/persistence/sync.ts`).
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`).
3. In the app, open **Settings** and switch sync on.

How conflicts are handled: if only one side changed since the last sync, that side wins. If both changed, the newest version wins and the other is kept as a "(conflict copy)" world, so nothing is lost.

> Configure Row Level Security for your tables before sharing a deployment. The bundled sync uses the anon key.

## Optional: server storage (Prisma)

Set `DATABASE_URL` to a Postgres database, then run `pnpm db:push`. `GET/PUT/DELETE /api/worlds/:id` will then store worlds server-side. Without it, they return `503`.

## Deploying

The app is a standard Next.js project.

- **Vercel:** import the repository. `vercel.json` is included, and no environment variables are required.
- **Render:** create a Blueprint from the repository. `render.yaml` is included.

## Testing

```bash
pnpm test           # unit tests (Vitest)
pnpm test:e2e       # browser tests (Playwright; run `pnpm exec playwright install chromium` once)
pnpm typecheck
```

## License

[MIT](LICENSE). Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).
