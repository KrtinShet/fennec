# E15: Mock-to-Real API Migration

## Overview

Remove all mock data fallbacks from frontend hooks and wire every data-fetching hook to its real API endpoint. This epic eliminates the `apps/web/src/api/mock/` directory entirely and ensures all hooks in `apps/web/src/api/` call real backend services.

## Priority

MEDIUM -- Required for production readiness but not blocking other frontend work.

## Dependencies

E03 (API Execution Services) -- real API endpoints must exist before hooks can be wired to them.

## Stories

| ID      | Story                                                                                    | Estimate        | Status      |
| ------- | ---------------------------------------------------------------------------------------- | --------------- | ----------- |
| E15-S01 | [Remove Mock Data Store](./stories/story-e15-s01-remove-mock-data-store/README.md)       | Week 13 Day 1-2 | Not Started |
| E15-S02 | [Activity & Cost API Wiring](./stories/story-e15-s02-activity-cost-api-wiring/README.md) | Week 13 Day 2-3 | Not Started |
| E15-S03 | [Flow API Wiring](./stories/story-e15-s03-flow-api-wiring/README.md)                     | Week 13 Day 3-4 | Not Started |

## Technical Notes

- All hooks live in `apps/web/src/api/` and follow the `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern via useMemo
- The `USE_REAL_API` conditional in hooks must be removed -- all hooks must unconditionally call real endpoints
- Mock data store lives at `apps/web/src/api/mock/store.ts` and `apps/web/src/api/mock/`
- Vitest tests that depend on mock data must be updated to use MSW or similar mocking
