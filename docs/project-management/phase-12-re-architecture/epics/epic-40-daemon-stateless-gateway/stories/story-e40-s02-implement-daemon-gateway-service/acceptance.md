# E40-S02 Acceptance Criteria

- [x] `apps/gateway/` exists as a buildable pnpm workspace package with its own entry point
- [x] `POST /execute` accepts an `ExecutionRequest`, validates it, and returns `{ requestId, status: 'accepted' }` within 100ms
- [x] `POST /execute` returns `{ error: 'CAPACITY_EXCEEDED' }` when active sessions at max
- [x] `GET /health` returns `activeSessions`, `maxSessions`, `uptime`, and correct `status` field
- [x] Results are delivered via HTTP POST to the API server's `/api/daemon-event` endpoint
- [x] Result delivery retries 3 times on transient failure before logging and discarding
- [x] `apps/api/src/services/queue.ts` no longer imports `writeToUnixSocket` or `defaultUnixSocketPath`
- [x] `apps/api/src/services/turn-processor.ts` no longer imports `writeToUnixSocket` or `defaultUnixSocketPath`
- [x] `gateway-client.ts` is the single call site for all execution dispatch from the API server
- [x] Unit tests for execute handler and result delivery pass
- [x] `pnpm typecheck` passes across all packages
- [x] `pnpm build` succeeds for `@fennec/gateway`

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
