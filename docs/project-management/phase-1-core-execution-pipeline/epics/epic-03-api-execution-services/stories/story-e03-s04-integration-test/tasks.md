# E03-S04: Tasks

## T1: End-to-end test: full execution pipeline

- [x] Create `apps/api/src/__tests__/execution-pipeline.test.ts`
- [x] Set up test database with workspace, project, and repository
- [x] Create a thread with an initial message
- [x] Queue the thread (set status to `queued`)
- [x] Wait for queue processor to pick up the thread
- [x] Verify sandbox boots (Docker provider for local testing)
- [x] Verify daemon starts inside sandbox
- [x] Simulate agent output (or use mock agent)
- [x] Verify messages appear in database via daemon event endpoint
- [x] Verify thread status transitions: `queued` -> `booting` -> `working` -> `awaiting_input`
- [x] Verify session_id is captured on thread record
- [x] Clean up sandbox and test data after test

## T2: Test error scenarios

- [x] Test sandbox boot failure: mock Docker to fail, verify retry behavior
- [x] Test daemon crash: kill daemon process, verify error status on thread
- [x] Test agent timeout: simulate idle agent, verify watchdog kills process
- [x] Test concurrent execution: queue multiple threads, verify concurrency limits
- [x] Test rate limiting: burst sandbox creation, verify throttling
- [x] Test invalid daemon events: POST malformed events, verify 400 response
- [x] Test unauthorized daemon events: POST without token, verify 401 response

## T3: Test thread status transitions through full lifecycle

- [x] Verify `queued` -> `booting` transition on dequeue
- [x] Verify `booting` -> `working` transition on agent start
- [x] Verify `working` -> `awaiting_input` transition on turn complete
- [x] Verify `working` -> `error` transition on agent error
- [x] Verify `error` -> `queued` transition on manual retry
- [x] Verify invalid transitions are rejected (e.g., `completed` -> `working`)
- [x] Verify status changes have timestamps
