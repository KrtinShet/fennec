# E39-S03 Acceptance Criteria

- [ ] `TurnProcessor.start()` subscribes to `turn_created` PgNotify events — verified by checking `SELECT pg_listening_channels()` after API startup shows `fennec:turns`
- [ ] `QueueProcessor.start()` subscribes to `task_queued` PgNotify events — verified by checking listening channels shows `fennec:tasks`
- [ ] Sending a message in the UI triggers turn processing in under 200ms (previously up to 2000ms) — verified via log timing output
- [ ] `DEFAULT_POLL_INTERVAL_MS` in both processors is set to `30_000` (30 seconds), not `2000`
- [ ] Fallback 30s poll still processes a pending turn that was inserted without a corresponding event (verified by direct DB insert + waiting 35s)
- [ ] `execution_complete` event is published after agent turn finishes — verified by adding temporary log subscriber at startup
- [ ] Sandbox status updates via `sandbox_status_changed` events update `execution_context.sandboxStatus` in real-time — verified in Drizzle Studio during a task run
- [ ] All integration tests pass
- [ ] `pnpm typecheck` passes

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
