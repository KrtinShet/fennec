# E40-S04 Acceptance Criteria

- [ ] `ProcessManager` exists at `apps/gateway/src/lib/process-manager.ts`
- [ ] `spawn()` returns a `sessionId` and registers the session in the registry
- [ ] Claude CLI is invoked with `--output-format stream-json` flag
- [ ] `--resume <sessionId>` is passed when `request.resumeSession === true`
- [ ] Each JSON line from Claude CLI stdout is parsed and delivered as an `ExecutionResult` event to the callback URL
- [ ] Process exit code 0 → `turn_complete` event delivered
- [ ] Process exit code non-0 → `error` event with exit code delivered
- [ ] Sessions idle longer than `idleTimeoutMs` are killed and an error event is delivered
- [ ] `drainAndShutdown()` resolves after all sessions exit (or 30s hard timeout)
- [ ] `activeSessions` count is accurate at all times (incremented on spawn, decremented on session end)
- [ ] `GET /health` reflects accurate `activeSessions` count
- [ ] All unit tests in `process-manager.test.ts` pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
