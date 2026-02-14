# E15-S01: Tasks

## T1: Audit all hooks in `apps/web/src/api/` -- identify which still use USE_REAL_API conditional

- [ ] Grep all files in `apps/web/src/api/` for `USE_REAL_API`, `mock`, `mockStore`, and similar patterns
- [ ] Create a checklist of every hook file that has mock fallback logic
- [ ] Document the real API endpoint each hook should call
- [ ] Identify any hooks that don't have a corresponding real API endpoint yet

## T2: Remove mock fallback from each hook file

- [ ] Remove `USE_REAL_API` conditional from `project.ts`
- [ ] Remove `USE_REAL_API` conditional from `repository.ts`
- [ ] Remove `USE_REAL_API` conditional from `thread.ts`
- [ ] Remove `USE_REAL_API` conditional from `task.ts`
- [ ] Remove `USE_REAL_API` conditional from `sprint.ts`
- [ ] Remove `USE_REAL_API` conditional from `activity.ts`
- [ ] Remove `USE_REAL_API` conditional from `cost.ts`
- [ ] Remove `USE_REAL_API` conditional from `flow.ts`
- [ ] Remove `USE_REAL_API` conditional from `dashboard.ts`
- [ ] Ensure each hook unconditionally uses `useQuery` / `useMutation` with real API calls

## T3: Delete `apps/web/src/api/mock/` directory entirely

- [ ] Remove `apps/web/src/api/mock/store.ts`
- [ ] Remove `apps/web/src/api/mock/data.ts` (or equivalent seed data files)
- [ ] Remove `apps/web/src/api/mock/` directory
- [ ] Verify no dangling imports remain across the codebase

## T4: Update all imports that reference mock store

- [ ] Search entire `apps/web/src/` for imports from `@/api/mock` or `./mock`
- [ ] Remove or replace all mock store imports
- [ ] Update any components that directly accessed mock data
- [ ] Verify `pnpm typecheck` passes with zero errors

## T5: Run all Vitest tests, fix failures from mock removal

- [ ] Run `pnpm test` and capture all failures
- [ ] Update hook tests to use MSW (Mock Service Worker) or similar for API mocking
- [ ] Update any snapshot tests affected by the migration
- [ ] Ensure all 51+ existing tests pass
- [ ] Add any missing tests for hooks that previously relied on mock data
