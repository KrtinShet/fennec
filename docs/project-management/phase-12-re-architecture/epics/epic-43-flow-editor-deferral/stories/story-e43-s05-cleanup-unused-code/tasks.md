# E43-S05 Task Breakdown

## T1. Delete flow editor components

- [ ] Delete `apps/web/src/components/flow-editor/` directory (6 files)
- [ ] Delete `apps/web/src/components/flows/` directory (7 files)
- [ ] Remove any re-exports of flow components from barrel files

## T2. Delete flow types and data hooks

- [ ] Delete `apps/web/src/types/flow.ts`
- [ ] Delete `apps/web/src/api/flow.ts`
- [ ] Remove flow type imports from any shared type files
- [ ] Remove flow-related entries from any type barrel exports

## T3. Remove @xyflow/react dependency

- [ ] Remove `@xyflow/react` from `apps/web/package.json`
- [ ] Run `pnpm install` to update lockfile
- [ ] Verify no other packages depend on `@xyflow/react`
- [ ] Remove any @xyflow CSS imports from global styles

## T4. Clean up dangling imports and verify

- [ ] Search codebase for any remaining flow-related imports
- [ ] Fix or remove any files that imported deleted flow modules
- [ ] Run `pnpm typecheck` to catch all broken references
- [ ] Run `pnpm build` to verify clean build
- [ ] Run `pnpm test` to verify no test regressions

---

Total Estimate: 3 hours
