# Sprint 21 - Core Services

## Status: Planned

## Scope

- Sprint ID: SPR-21
- Duration: Weeks 41-42
- Goal: Complete event-driven wiring, extract the daemon into a stateless gateway, and begin splitting the monolith API into domain services.

## Committed Stories

| Story ID | Story                                                                                                                                     | Epic | Planned Window  |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E39-S03  | [Replace Queue Polling](../../epics/epic-39-event-driven-architecture/stories/story-e39-s03-replace-queue-polling/tasks.md)               | E39  | Week 41 Day 1-3 |
| E39-S04  | [Frontend WebSocket Push](../../epics/epic-39-event-driven-architecture/stories/story-e39-s04-frontend-websocket-push/tasks.md)           | E39  | Week 41 Day 3-5 |
| E39-S05  | [Remove All Polling](../../epics/epic-39-event-driven-architecture/stories/story-e39-s05-remove-polling/tasks.md)                         | E39  | Week 42 Day 1-2 |
| E40-S01  | [Design Daemon Gateway](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s01-design-stateless-daemon-gateway/tasks.md)      | E40  | Week 41 Day 1-2 |
| E40-S02  | [Implement Gateway Service](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s02-implement-daemon-gateway-service/tasks.md) | E40  | Week 41 Day 3-5 |
| E40-S03  | [Refactor Sandbox](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s03-refactor-sandbox-pure-environment/tasks.md)         | E40  | Week 42 Day 1-3 |
| E40-S04  | [Process Lifecycle](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s04-agent-process-lifecycle-management/tasks.md)       | E40  | Week 42 Day 3-4 |
| E40-S05  | [Integration Testing](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s05-integration-testing/tasks.md)                    | E40  | Week 42 Day 4-5 |
| E41-S01  | [Design Service Boundaries](../../epics/epic-41-domain-service-split/stories/story-e41-s01-design-service-boundary-architecture/tasks.md) | E41  | Week 41 Day 1-2 |
| E41-S02  | [Extract Execution Engine](../../epics/epic-41-domain-service-split/stories/story-e41-s02-extract-execution-engine/tasks.md)              | E41  | Week 42 Day 1-5 |

## Exit Criteria

- [ ] All polling patterns removed from API server and frontend
- [ ] Daemon gateway runs as standalone service, receives execution requests, streams results
- [ ] Sandboxes contain no daemon code (pure filesystem + shell)
- [ ] Agent process lifecycle fully managed by gateway (spawn, monitor, restart, cleanup)
- [ ] E2B and Docker integration tests pass with new gateway
- [ ] Service boundary architecture documented and approved
- [ ] Execution engine extracted as separate process (queue + turn processor + sandbox manager)

## Detailed Plan

- [Execution Plan](./execution-plan.md)
