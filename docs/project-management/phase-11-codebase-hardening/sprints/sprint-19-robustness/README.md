# Sprint 19 - Robustness

## Status: Not Started

## Scope

- Sprint ID: SPR-19
- Duration: Weeks 37-38
- Goal: Fix schema issues, complete type definitions, remove dead code, and clean up tech debt for long-term maintainability.

## Committed Stories

| Story ID | Story                                                                                                                               | Epic | Planned Window  |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E36-S01  | [Fix Type-Schema Mismatches](../../epics/epic-36-db-schema-package-infra/stories/story-e36-s01-fix-type-schema-mismatches/tasks.md) | E36  | Week 37 Day 1-2 |
| E36-S02  | [Fix Schema Correctness](../../epics/epic-36-db-schema-package-infra/stories/story-e36-s02-fix-schema-correctness/tasks.md)         | E36  | Week 37 Day 2-3 |
| E36-S03  | [Fix Package Configuration](../../epics/epic-36-db-schema-package-infra/stories/story-e36-s03-fix-package-configuration/tasks.md)   | E36  | Week 37 Day 4-5 |
| E36-S04  | [Fix Runtime Issues](../../epics/epic-36-db-schema-package-infra/stories/story-e36-s04-fix-runtime-issues/tasks.md)                 | E36  | Week 37 Day 4-5 |
| E37-S01  | [Complete Type Definitions](../../epics/epic-37-types-dead-code-cleanup/stories/story-e37-s01-complete-type-definitions/tasks.md)   | E37  | Week 37 Day 1-3 |
| E37-S02  | [Fix Package Issues](../../epics/epic-37-types-dead-code-cleanup/stories/story-e37-s02-fix-package-issues/tasks.md)                 | E37  | Week 38 Day 1-2 |
| E37-S03  | [Remove Dead Code](../../epics/epic-37-types-dead-code-cleanup/stories/story-e37-s03-remove-dead-code/tasks.md)                     | E37  | Week 38 Day 3-5 |

## Exit Criteria

- [ ] All type interfaces match their DB schema counterparts
- [ ] All timestamps use `withTimezone: true`
- [ ] Financial amounts use `numeric` type, not `real`
- [ ] workspaceMember has unique constraint on (workspaceId, userId)
- [ ] All 27 DB entities have corresponding type definitions
- [ ] All dead code removed (ORPC client, unused functions, dead fetcher)
- [ ] `@fennec/utils` typecheck passes (vitest dep added)
- [ ] All 217+ tests still pass
- [ ] `pnpm typecheck` passes cleanly

## Detailed Plan

- [Execution Plan](./execution-plan.md)
