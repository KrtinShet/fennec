# E15-S01: Tasks

## T1: Audit all hooks in `apps/web/src/api/` -- identify which still use USE_REAL_API conditional

- [x] Grep all files in `apps/web/src/api/` for `USE_REAL_API`, `mock`, `mockStore`, and similar patterns
- [x] Create a checklist of every hook file that has mock fallback logic
- [x] Document the real API endpoint each hook should call
- [x] Identify any hooks that don't have a corresponding real API endpoint yet

## T2: Remove mock fallback from each hook file

- [x] Remove `USE_REAL_API` conditional from `project.ts`
- [x] Remove `USE_REAL_API` conditional from `repository.ts`
- [x] Remove `USE_REAL_API` conditional from `thread.ts`
- [x] Remove `USE_REAL_API` conditional from `task.ts`
- [x] Remove `USE_REAL_API` conditional from `sprint.ts`
- [x] Remove `USE_REAL_API` conditional from `activity.ts`
- [x] Remove `USE_REAL_API` conditional from `cost.ts`
- [x] Remove `USE_REAL_API` conditional from `flow.ts`
- [x] Remove `USE_REAL_API` conditional from `dashboard.ts`
- [x] Ensure each hook unconditionally uses `useQuery` / `useMutation` with real API calls

## T3: Delete `apps/web/src/api/mock/` directory entirely

- [x] Remove `apps/web/src/api/mock/store.ts`
- [x] Remove `apps/web/src/api/mock/data.ts` (or equivalent seed data files)
- [x] Remove `apps/web/src/api/mock/` directory
- [x] Verify no dangling imports remain across the codebase

## T4: Update all imports that reference mock store

- [x] Search entire `apps/web/src/` for imports from `@/api/mock` or `./mock`
- [x] Remove or replace all mock store imports
- [x] Update any components that directly accessed mock data
- [x] Verify `pnpm typecheck` passes with zero errors

## T5: Run all Vitest tests, fix failures from mock removal

- [x] Run `pnpm test` and capture all failures
- [x] Update hook tests to use MSW (Mock Service Worker) or similar for API mocking
- [x] Update any snapshot tests affected by the migration
- [x] Ensure all 51+ existing tests pass
- [x] Add any missing tests for hooks that previously relied on mock data
