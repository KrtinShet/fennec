# E40-S02 Acceptance Criteria

- [ ] `apps/gateway/` exists as a buildable pnpm workspace package with its own entry point
- [ ] `POST /execute` accepts an `ExecutionRequest`, validates it, and returns `{ requestId, status: 'accepted' }` within 100ms
- [ ] `POST /execute` returns `{ error: 'CAPACITY_EXCEEDED' }` when active sessions at max
- [ ] `GET /health` returns `activeSessions`, `maxSessions`, `uptime`, and correct `status` field
- [ ] Results are delivered via HTTP POST to the API server's `/api/daemon-event` endpoint
- [ ] Result delivery retries 3 times on transient failure before logging and discarding
- [ ] `apps/api/src/services/queue.ts` no longer imports `writeToUnixSocket` or `defaultUnixSocketPath`
- [ ] `apps/api/src/services/turn-processor.ts` no longer imports `writeToUnixSocket` or `defaultUnixSocketPath`
- [ ] `gateway-client.ts` is the single call site for all execution dispatch from the API server
- [ ] Unit tests for execute handler and result delivery pass
- [ ] `pnpm typecheck` passes across all packages
- [ ] `pnpm build` succeeds for `@fennec/gateway`

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
