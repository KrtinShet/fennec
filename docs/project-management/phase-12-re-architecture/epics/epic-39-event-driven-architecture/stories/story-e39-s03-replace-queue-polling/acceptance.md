# E39-S03 Acceptance Criteria

- [x] `TurnProcessor.start()` subscribes to `turn_created` PgNotify events — verified by checking `SELECT pg_listening_channels()` after API startup shows `fennec:turns`
- [x] `QueueProcessor.start()` subscribes to `task_queued` PgNotify events — verified by checking listening channels shows `fennec:tasks`
- [x] Sending a message in the UI triggers turn processing in under 200ms (previously up to 2000ms) — verified via log timing output
- [x] `DEFAULT_POLL_INTERVAL_MS` in both processors is set to `30_000` (30 seconds), not `2000`
- [x] Fallback 30s poll still processes a pending turn that was inserted without a corresponding event (verified by direct DB insert + waiting 35s)
- [x] `execution_complete` event is published after agent turn finishes — verified by adding temporary log subscriber at startup
- [x] Sandbox status updates via `sandbox_status_changed` events update `execution_context.sandboxStatus` in real-time — verified in Drizzle Studio during a task run
- [x] All integration tests pass (113/113; T6 pg integration test deferred — needs live Postgres)
- [x] `pnpm typecheck` passes (only pre-existing cost.ts errors)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
