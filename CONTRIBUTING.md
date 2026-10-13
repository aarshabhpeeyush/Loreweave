# Contributing to Loreweave

Thanks for helping! Loreweave is MIT-licensed and contributions of all sizes are welcome.

## Getting set up

```bash
corepack enable
pnpm install
pnpm dev
```

Before opening a pull request:

```bash
pnpm typecheck
pnpm test
pnpm test:e2e   # needs `pnpm exec playwright install chromium` once
```

## Ground rules

- **Local-first is non-negotiable.** The app must work offline with no account. Anything that touches the network must be opt-in and must degrade gracefully when it isn't configured.
- **Schemas are the source of truth.** To add a field or entity type, start in `lib/schemas/entities.ts`: add the Zod schema, an `ENTITY_META` entry and `FIELD_DEFS`. The inspector, wiki, Markdown export and validation all pick it up from there.
- **Mutations go through the store.** Use the actions in `lib/store/canvasStore.ts` so undo/redo, autosave (`revision`) and logging keep working.
- **Log meaningful events** with `lib/logger.ts`. Don't use bare `console.log`.
- **Don't break old files.** If you change the `WorldDoc` shape, bump `schemaVersion` and add a migration on load.

## Adding a new node type

1. Add it to `ENTITY_TYPES`, `ENTITY_META`, the discriminated union and `FIELD_DEFS` in `lib/schemas/entities.ts`.
2. Add an icon in `components/nodes/typeIcons.tsx`.
3. Register a renderer in `components/canvas/Board.tsx`. Reuse `EntityCard` or `CompactNode` where possible.
4. Add tests.

## Pull requests

- Keep PRs focused, and describe the user-visible change.
- Include tests for logic changes, and a screenshot for UI changes.
- Be kind in reviews. See the [Contributor Covenant](https://www.contributor-covenant.org/).

## Reporting bugs

Please include steps to reproduce, browser and OS, and, if possible, the output of `__loreweaveLogs()` from the browser console. It records recent actions and errors, but not your world content.
