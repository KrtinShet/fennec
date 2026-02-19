# E40-S04 Acceptance Criteria

- [x] `ProcessManager` exists at `apps/gateway/src/lib/process-manager.ts`
- [x] `spawn()` returns a `sessionId` and registers the session in the registry
- [x] Claude CLI is invoked with `--output-format stream-json` flag
- [x] `--resume <sessionId>` is passed when `request.resumeSession === true`
- [x] Each JSON line from Claude CLI stdout is parsed and delivered as an `ExecutionResult` event to the callback URL
- [x] Process exit code 0 → `turn_complete` event delivered
- [x] Process exit code non-0 → `error` event with exit code delivered
- [x] Sessions idle longer than `idleTimeoutMs` are killed and an error event is delivered
- [x] `drainAndShutdown()` resolves after all sessions exit (or 30s hard timeout)
- [x] `activeSessions` count is accurate at all times (incremented on spawn, decremented on session end)
- [x] `GET /health` reflects accurate `activeSessions` count
- [x] All unit tests in `process-manager.test.ts` pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
