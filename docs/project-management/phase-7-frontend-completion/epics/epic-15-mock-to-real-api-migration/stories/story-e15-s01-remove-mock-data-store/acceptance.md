# E15-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: No mock data remains in the codebase

- [ ] `apps/web/src/api/mock/` directory does not exist
- [ ] `grep -r "USE_REAL_API" apps/web/src/` returns zero results
- [ ] `grep -r "mockStore" apps/web/src/` returns zero results
- [ ] No imports reference the deleted mock directory

### AC2: All hooks call real API endpoints

- [ ] Every hook in `apps/web/src/api/` uses `useQuery` or `useMutation` with a real API URL
- [ ] No conditional logic switches between mock and real data sources
- [ ] Each hook follows the `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern

### AC3: All tests pass

- [ ] `pnpm test` passes with zero failures
- [ ] `pnpm typecheck` passes with zero errors
- [ ] `pnpm lint` passes with zero errors

### AC4: Application functions correctly with real API

- [ ] App loads without console errors when real API is running
- [ ] Loading states display correctly while data fetches
- [ ] Error states display correctly when API is unavailable
