# E43-S05 Task Breakdown

## T1. Delete flow editor components

- [x] Delete `apps/web/src/components/flow-editor/` directory (6 files)
- [x] Delete `apps/web/src/components/flows/` directory (7 files)
- [x] Remove any re-exports of flow components from barrel files

## T2. Delete flow types and data hooks

- [x] Delete `apps/web/src/types/flow.ts`
- [x] Delete `apps/web/src/api/flow.ts`
- [x] Remove flow type imports from any shared type files
- [x] Remove flow-related entries from any type barrel exports

## T3. Remove @xyflow/react dependency

- [x] Remove `@xyflow/react` from `apps/web/package.json`
- [x] Run `pnpm install` to update lockfile
- [x] Verify no other packages depend on `@xyflow/react`
- [x] Remove any @xyflow CSS imports from global styles

## T4. Clean up dangling imports and verify

- [x] Search codebase for any remaining flow-related imports
- [x] Fix or remove any files that imported deleted flow modules
- [x] Run `pnpm typecheck` to catch all broken references
- [x] Run `pnpm build` to verify clean build
- [x] Run `pnpm test` to verify no test regressions

---

Total Estimate: 3 hours
