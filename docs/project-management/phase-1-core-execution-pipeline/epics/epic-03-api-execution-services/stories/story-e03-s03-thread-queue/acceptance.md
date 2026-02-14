# E03-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Queued threads are processed automatically

- [ ] Threads with `status = 'queued'` are picked up within 2 seconds
- [ ] Thread transitions through: `queued` -> `booting` -> `working`
- [ ] Multiple queued threads are processed concurrently (up to limit)

### AC2: Concurrency limits are respected

- [ ] No more than N threads execute simultaneously per workspace
- [ ] Threads from other workspaces continue processing while one is at limit
- [ ] Threads waiting for capacity are processed once slots free up

### AC3: Rate limiting prevents abuse

- [ ] Sandbox creation is rate-limited per workspace
- [ ] Rate-limited requests are queued, not rejected
- [ ] Rate limiting does not block other workspaces

### AC4: Full execution flow works

- [ ] Thread message reaches the daemon inside the sandbox
- [ ] Agent output streams back via daemon events
- [ ] Thread status reflects current execution state

### AC5: Failures are handled gracefully

- [ ] Transient failures trigger retry with backoff
- [ ] Permanent failures move thread to dead letter queue
- [ ] Failed threads can be manually retried via API
- [ ] Failure reasons are stored for debugging
