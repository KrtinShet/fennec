# Sprint 18 - Correctness

## Status: In Progress

## Scope

- Sprint ID: SPR-18
- Duration: Weeks 35-36
- Goal: Fix API server bugs and web frontend wiring issues to make Fennec usable end-to-end.

## Committed Stories

| Story ID | Story                                                                                                                               | Epic | Planned Window  |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E34-S01  | [Fix Error Handling](../../epics/epic-34-api-server-correctness/stories/story-e34-s01-fix-error-handling/tasks.md)                  | E34  | Week 35 Day 1-2 |
| E34-S02  | [Fix Data Integrity](../../epics/epic-34-api-server-correctness/stories/story-e34-s02-fix-data-integrity/tasks.md)                  | E34  | Week 35 Day 3-5 |
| E34-S03  | [Fix Resource Management](../../epics/epic-34-api-server-correctness/stories/story-e34-s03-fix-resource-management/tasks.md)        | E34  | Week 35 Day 5   |
| E35-S01  | [Fix WebSocket Connections](../../epics/epic-35-web-frontend-ux-fixes/stories/story-e35-s01-fix-websocket-connections/tasks.md)     | E35  | Week 35 Day 1-2 |
| E35-S02  | [Fix Workspace Context Usage](../../epics/epic-35-web-frontend-ux-fixes/stories/story-e35-s02-fix-workspace-context-usage/tasks.md) | E35  | Week 35 Day 3-4 |
| E35-S03  | [Fix API Wiring](../../epics/epic-35-web-frontend-ux-fixes/stories/story-e35-s03-fix-api-wiring/tasks.md)                           | E35  | Week 36 Day 1-3 |
| E35-S04  | [Fix UI Issues](../../epics/epic-35-web-frontend-ux-fixes/stories/story-e35-s04-fix-ui-issues/tasks.md)                             | E35  | Week 36 Day 3-5 |

## Exit Criteria

- [x] All error classes extend AppError — correct HTTP status codes returned
- [x] Flow routes have proper error handling
- [x] CLI-created threads have valid workspaceId
- [ ] Single shared WebSocket connection per user
- [ ] All 10 `workspaces[0]` locations replaced with context
- [ ] `useCreateTask` sends all parameters
- [ ] Flows save button wired to API
- [ ] Sidebar uses Next.js `<Link>` for client-side navigation
- [ ] All 217+ tests still pass

## Detailed Plan

- [Execution Plan](./execution-plan.md)
