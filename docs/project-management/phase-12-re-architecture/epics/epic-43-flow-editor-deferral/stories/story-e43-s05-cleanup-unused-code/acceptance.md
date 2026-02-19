# E43-S05 Acceptance Criteria

- [x] `apps/web/src/components/flow-editor/` directory is deleted
- [x] `apps/web/src/components/flows/` directory is deleted
- [x] `apps/web/src/types/flow.ts` is deleted
- [x] `apps/web/src/api/flow.ts` is deleted
- [x] `@xyflow/react` is removed from `apps/web/package.json`
- [x] No remaining imports reference deleted flow modules
- [x] `pnpm typecheck` passes cleanly
- [x] `pnpm build` succeeds
- [x] `pnpm test` passes with no regressions
- [x] `grep -r "flow-editor\|flow\.ts\|xyflow" apps/web/src/` returns zero results
