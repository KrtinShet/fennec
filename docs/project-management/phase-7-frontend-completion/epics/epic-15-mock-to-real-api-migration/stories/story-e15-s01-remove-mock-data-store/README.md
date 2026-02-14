# E15-S01: Remove Mock Data Store

## Description

Audit all hooks in `apps/web/src/api/` to identify which still use the `USE_REAL_API` conditional, remove mock fallbacks from every hook file, delete the mock data directory entirely, and fix all test failures caused by the removal.

## Sprint

SPR-07 (Week 13 Day 1-2)

## Dependencies

E03 (API Execution Services) -- real API endpoints must be operational.

## Deliverables

- All hook files in `apps/web/src/api/` call real API endpoints unconditionally
- `apps/web/src/api/mock/` directory deleted
- All imports referencing mock store updated or removed
- All Vitest tests pass after migration

## Files Modified/Created

- `apps/web/src/api/project.ts`
- `apps/web/src/api/repository.ts`
- `apps/web/src/api/thread.ts`
- `apps/web/src/api/task.ts`
- `apps/web/src/api/sprint.ts`
- `apps/web/src/api/activity.ts`
- `apps/web/src/api/cost.ts`
- `apps/web/src/api/flow.ts`
- `apps/web/src/api/dashboard.ts`
- `apps/web/src/api/mock/` (deleted)
- `apps/web/src/__tests__/` (updated tests)
