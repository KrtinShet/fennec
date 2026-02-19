# E41-S04 Acceptance Criteria

- [x] `PgNotifyClient` in `packages/realtime/` reconnects automatically after connection drop without manual restart
- [x] After reconnect, all previously registered channels are re-subscribed
- [x] Trace IDs are generated at API server ingress and propagate through pg NOTIFY payloads and HTTP headers to execution engine, worker, and gateway
- [x] All structured log lines in all three processes include `traceId` when available
- [x] Cross-service error handling contract document exists at `docs/system-design/cross-service-error-handling.md`
- [x] `CAPACITY_EXCEEDED` from gateway causes task re-queue with `retryAfter` set
- [x] `job_failed` from worker causes task/turn to be marked failed in DB
- [x] `getServiceUrl()` throws at startup if any required service URL env var is missing
- [x] `docker-compose.yml` has `execution`, `worker`, `gateway` services with correct inter-service URLs
- [x] API server `/api/health` includes `dependencies` field showing health of downstream services
- [x] `pnpm typecheck` passes

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
