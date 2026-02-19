# E39-S02 Acceptance Criteria

- [x] `packages/realtime/src/pg-notify.ts` exists with `PgNotifyService` class implementing connect, listen, notify, subscribe, and reconnect methods
- [x] `packages/realtime/src/local-event-bus.ts` exists with `LocalEventBus` class
- [x] `packages/realtime/src/composite-event-bus.ts` exists with `CompositeEventBus` class
- [x] `apps/api/src/lib/event-bus.ts` exports singleton `eventBus` and `initEventBus()`
- [ ] API server starts without error with event bus initialized — verified by health check log: `[event-bus] Connected to PostgreSQL LISTEN/NOTIFY` (requires running server)
- [ ] Publishing a `turn_created` event via `eventBus.publish(...)` in the turn dispatch handler is observable via `SELECT pg_listening_channels()` in psql (requires running server)
- [ ] Reconnect logic triggers when DB connection is killed — verified by manually running `SELECT pg_terminate_backend(pid)` and observing reconnect log within 5 seconds (requires running server)
- [x] Payload > 7950 bytes is rejected with a clear error log (not a silent failure)
- [x] All new unit tests pass (`pnpm --filter realtime test`)
- [x] `pnpm typecheck` passes

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
