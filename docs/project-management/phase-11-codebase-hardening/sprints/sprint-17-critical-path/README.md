# Sprint 17 - Critical Path

## Status: Not Started

## Scope

- Sprint ID: SPR-17
- Duration: Weeks 33-34
- Goal: Unblock the core execution pipeline, close all security/authorization holes, and fix CLI authentication so Fennec can be dogfooded.

## Committed Stories

| Story ID | Story                                                                                                                                            | Epic | Planned Window  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | --------------- |
| E31-S01  | [Fix Thread Lock Lifecycle](../../epics/epic-31-execution-pipeline-fixes/stories/story-e31-s01-fix-thread-lock-lifecycle/tasks.md)               | E31  | Week 33 Day 1-2 |
| E31-S02  | [Fix Sandbox Status Management](../../epics/epic-31-execution-pipeline-fixes/stories/story-e31-s02-fix-sandbox-status-management/tasks.md)       | E31  | Week 33 Day 1-2 |
| E31-S03  | [Unify Processing Systems](../../epics/epic-31-execution-pipeline-fixes/stories/story-e31-s03-unify-processing-systems/tasks.md)                 | E31  | Week 33 Day 3-5 |
| E31-S04  | [Fix Daemon Lifecycle](../../epics/epic-31-execution-pipeline-fixes/stories/story-e31-s04-fix-daemon-lifecycle/tasks.md)                         | E31  | Week 33 Day 3-5 |
| E32-S01  | [Fix Project & Thread Authorization](../../epics/epic-32-security-authorization/stories/story-e32-s01-fix-project-thread-authorization/tasks.md) | E32  | Week 33 Day 1-3 |
| E32-S02  | [Fix Service Ownership Checks](../../epics/epic-32-security-authorization/stories/story-e32-s02-fix-service-ownership-checks/tasks.md)           | E32  | Week 33 Day 3-5 |
| E32-S03  | [Fix Client-Side Security](../../epics/epic-32-security-authorization/stories/story-e32-s03-fix-client-side-security/tasks.md)                   | E32  | Week 34 Day 1-2 |
| E33-S01  | [Fix CLI Auth Flow](../../epics/epic-33-cli-auth-mcp-fixes/stories/story-e33-s01-fix-cli-auth-flow/tasks.md)                                     | E33  | Week 34 Day 1-3 |
| E33-S02  | [Fix CLI Session Commands](../../epics/epic-33-cli-auth-mcp-fixes/stories/story-e33-s02-fix-cli-session-commands/tasks.md)                       | E33  | Week 34 Day 3-5 |

## Exit Criteria

- [ ] Task execution works end-to-end: message → queue → sandbox → daemon → agent → response
- [ ] Thread locks acquired and released correctly
- [ ] Sandbox persists across turns (not re-provisioned every time)
- [ ] All routes enforce workspace membership checks
- [ ] CLI `fennec auth login` and `fennec auth status` work correctly
- [ ] MCP config generation reads correct file paths
- [ ] No shell injection vectors in CLI git operations
- [ ] All 217+ tests still pass

## Detailed Plan

- [Execution Plan](./execution-plan.md)
