# E03-S04: Tasks

## T1: End-to-end test: full execution pipeline

- [ ] Create `apps/api/src/__tests__/execution-pipeline.test.ts`
- [ ] Set up test database with workspace, project, and repository
- [ ] Create a thread with an initial message
- [ ] Queue the thread (set status to `queued`)
- [ ] Wait for queue processor to pick up the thread
- [ ] Verify sandbox boots (Docker provider for local testing)
- [ ] Verify daemon starts inside sandbox
- [ ] Simulate agent output (or use mock agent)
- [ ] Verify messages appear in database via daemon event endpoint
- [ ] Verify thread status transitions: `queued` -> `booting` -> `working` -> `awaiting_input`
- [ ] Verify session_id is captured on thread record
- [ ] Clean up sandbox and test data after test

## T2: Test error scenarios

- [ ] Test sandbox boot failure: mock Docker to fail, verify retry behavior
- [ ] Test daemon crash: kill daemon process, verify error status on thread
- [ ] Test agent timeout: simulate idle agent, verify watchdog kills process
- [ ] Test concurrent execution: queue multiple threads, verify concurrency limits
- [ ] Test rate limiting: burst sandbox creation, verify throttling
- [ ] Test invalid daemon events: POST malformed events, verify 400 response
- [ ] Test unauthorized daemon events: POST without token, verify 401 response

## T3: Test thread status transitions through full lifecycle

- [ ] Verify `queued` -> `booting` transition on dequeue
- [ ] Verify `booting` -> `working` transition on agent start
- [ ] Verify `working` -> `awaiting_input` transition on turn complete
- [ ] Verify `working` -> `error` transition on agent error
- [ ] Verify `error` -> `queued` transition on manual retry
- [ ] Verify invalid transitions are rejected (e.g., `completed` -> `working`)
- [ ] Verify status changes have timestamps
