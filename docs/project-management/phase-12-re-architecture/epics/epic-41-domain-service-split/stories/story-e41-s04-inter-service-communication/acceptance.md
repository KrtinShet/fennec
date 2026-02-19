# E41-S04 Acceptance Criteria

- [ ] `PgNotifyClient` in `packages/realtime/` reconnects automatically after connection drop without manual restart
- [ ] After reconnect, all previously registered channels are re-subscribed
- [ ] Trace IDs are generated at API server ingress and propagate through pg NOTIFY payloads and HTTP headers to execution engine, worker, and gateway
- [ ] All structured log lines in all three processes include `traceId` when available
- [ ] Cross-service error handling contract document exists at `docs/system-design/cross-service-error-handling.md`
- [ ] `CAPACITY_EXCEEDED` from gateway causes task re-queue with `retryAfter` set
- [ ] `job_failed` from worker causes task/turn to be marked failed in DB
- [ ] `getServiceUrl()` throws at startup if any required service URL env var is missing
- [ ] `docker-compose.yml` has `execution`, `worker`, `gateway` services with correct inter-service URLs
- [ ] API server `/api/health` includes `dependencies` field showing health of downstream services
- [ ] `pnpm typecheck` passes

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
