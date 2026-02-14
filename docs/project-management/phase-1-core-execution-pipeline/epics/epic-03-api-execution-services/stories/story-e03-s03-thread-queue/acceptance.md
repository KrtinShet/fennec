# E03-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Queued threads are processed automatically

- [x] Threads with `status = 'queued'` are picked up within 2 seconds
- [x] Thread transitions through: `queued` -> `booting` -> `working`
- [x] Multiple queued threads are processed concurrently (up to limit)

### AC2: Concurrency limits are respected

- [x] No more than N threads execute simultaneously per workspace
- [x] Threads from other workspaces continue processing while one is at limit
- [x] Threads waiting for capacity are processed once slots free up

### AC3: Rate limiting prevents abuse

- [x] Sandbox creation is rate-limited per workspace
- [x] Rate-limited requests are queued, not rejected
- [x] Rate limiting does not block other workspaces

### AC4: Full execution flow works

- [x] Thread message reaches the daemon inside the sandbox
- [x] Agent output streams back via daemon events
- [x] Thread status reflects current execution state

### AC5: Failures are handled gracefully

- [x] Transient failures trigger retry with backoff
- [x] Permanent failures move thread to dead letter queue
- [x] Failed threads can be manually retried via API
- [x] Failure reasons are stored for debugging
