# SPR-21 Execution Plan

## Parallel Tracks

**Track C (E39 completion):** Event-driven wiring across services
**Track D (E40):** Daemon stateless gateway extraction
**Track E (E41 start):** Domain service boundary design + execution engine extraction

Tracks C, D, E run in parallel. Track D depends on E39-S02 (PgNotify) from SPR-20.

---

## Week 41 Day 1-2

### Track C

- [x] [E39-S03 - Replace Queue Polling](../../epics/epic-39-event-driven-architecture/stories/story-e39-s03-replace-queue-polling/tasks.md) (start)
  - Turn processor triggers on turn_created notification
  - Queue processor triggers on task_queued notification

### Track D

- [x] [E40-S01 - Design Daemon Gateway](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s01-design-stateless-daemon-gateway/tasks.md)
  - Architecture doc, API contract, deployment topology

### Track E

- [x] [E41-S01 - Design Service Boundaries](../../epics/epic-41-domain-service-split/stories/story-e41-s01-design-service-boundary-architecture/tasks.md)
  - Service mapping (API server vs execution engine vs worker)
  - DB connection strategy, IPC design

## Week 41 Day 3-5

### Track C

- [x] E39-S03 (complete) — Sandbox manager listens for execution_complete
- [x] [E39-S04 - Frontend WebSocket Push](../../epics/epic-39-event-driven-architecture/stories/story-e39-s04-frontend-websocket-push/tasks.md)
  - Server pushes React Query invalidation keys via WebSocket
  - Remove refetchInterval from all hooks

### Track D

- [ ] [E40-S02 - Implement Gateway Service](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s02-implement-daemon-gateway-service/tasks.md)
  - Scaffold apps/gateway, execution request handler, result streaming

## Week 42 Day 1-3

### Track C

- [ ] [E39-S05 - Remove All Polling](../../epics/epic-39-event-driven-architecture/stories/story-e39-s05-remove-polling/tasks.md)
  - Audit entire codebase for setInterval/setTimeout polling
  - Replace each with event-driven alternative
  - Performance benchmark

### Track D

- [ ] [E40-S03 - Refactor Sandbox](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s03-refactor-sandbox-pure-environment/tasks.md)
  - Strip daemon from Docker image and E2B template
  - Update SandboxProvider interface

### Track E

- [ ] [E41-S02 - Extract Execution Engine](../../epics/epic-41-domain-service-split/stories/story-e41-s02-extract-execution-engine/tasks.md) (start)
  - Move queue.ts, turn-processor.ts, sandbox-manager.ts to apps/execution

## Week 42 Day 3-5

### Track D

- [ ] [E40-S04 - Process Lifecycle](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s04-agent-process-lifecycle-management/tasks.md)
  - Process manager, session tracking, restart logic

- [ ] [E40-S05 - Integration Testing](../../epics/epic-40-daemon-stateless-gateway/stories/story-e40-s05-integration-testing/tasks.md)
  - Docker + E2B integration tests, chaos testing

### Track E (continued)

- [ ] E41-S02 (complete) — Own entry point, health checks, event-driven triggers

## Sprint Cadence

- Daily standup: coordinate Track C (events) with Track D (daemon) — daemon gateway needs event bus.
- Mid-sprint review (Week 41 Day 5): verify gateway API contract matches execution engine expectations.
- Sprint demo: demonstrate zero-polling API server + stateless daemon gateway + extracted execution engine.
