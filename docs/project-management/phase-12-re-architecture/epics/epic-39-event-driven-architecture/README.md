# E39 - Event-Driven Architecture

Replace all polling loops in Fennec with an event-driven dispatch system. The turn processor polls every 2s, the queue processor polls, and the frontend polls via React Query `refetchInterval`. This wastes CPU and adds latency. The solution: PostgreSQL `LISTEN/NOTIFY` for cross-process events, an in-memory `EventEmitter` for in-process events, and WebSocket push for frontend cache invalidation — zero polling.

## Priority

HIGH — Reduces server load, eliminates artificial 2-second turn-start latency, and enables real-time UX without refetch churn.

## Dependencies

- None within Phase 12 (can run in parallel with E38)
- E39-S03 benefits from E38-S02 being complete (execution context service) but is not blocked by it

## Sprint Coverage

- Sprint 20 (E39-S01 through E39-S03)
- Sprint 21 (E39-S04 through E39-S05)

## Stories

| Story ID | Story                                                                                                       | Sprint    | Planned Window  | Status      |
| -------- | ----------------------------------------------------------------------------------------------------------- | --------- | --------------- | ----------- |
| E39-S01  | [Design Event Bus Architecture](./stories/story-e39-s01-design-event-bus/README.md)                         | Sprint 20 | Week 40 Day 1-2 | Done        |
| E39-S02  | [Implement PgNotify Service](./stories/story-e39-s02-pgnotify-service/README.md)                            | Sprint 20 | Week 40 Day 2-4 | Not Started |
| E39-S03  | [Replace Queue Polling with Event-Driven Dispatch](./stories/story-e39-s03-replace-queue-polling/README.md) | Sprint 20 | Week 40 Day 4-5 | Not Started |
| E39-S04  | [Replace Frontend Polling with WebSocket Push](./stories/story-e39-s04-frontend-websocket-push/README.md)   | Sprint 21 | Week 42 Day 1-3 | Not Started |
| E39-S05  | [Remove All Polling Patterns](./stories/story-e39-s05-remove-polling/README.md)                             | Sprint 21 | Week 42 Day 3-5 | Not Started |

## Progress Snapshot

- [x] E39-S01 Design Event Bus Architecture
- [ ] E39-S02 Implement PgNotify Service
- [ ] E39-S03 Replace Queue Polling with Event-Driven Dispatch
- [ ] E39-S04 Replace Frontend Polling with WebSocket Push
- [ ] E39-S05 Remove All Polling Patterns

## Story Folder

- [Story Index](./stories/README.md)
