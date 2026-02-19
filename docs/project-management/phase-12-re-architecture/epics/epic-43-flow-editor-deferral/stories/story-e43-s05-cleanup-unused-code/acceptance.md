# E43-S05 Acceptance Criteria

- [ ] `apps/web/src/components/flow-editor/` directory is deleted
- [ ] `apps/web/src/components/flows/` directory is deleted
- [ ] `apps/web/src/types/flow.ts` is deleted
- [ ] `apps/web/src/api/flow.ts` is deleted
- [ ] `@xyflow/react` is removed from `apps/web/package.json`
- [ ] No remaining imports reference deleted flow modules
- [ ] `pnpm typecheck` passes cleanly
- [ ] `pnpm build` succeeds
- [ ] `pnpm test` passes with no regressions
- [ ] `grep -r "flow-editor\|flow\.ts\|xyflow" apps/web/src/` returns zero results
