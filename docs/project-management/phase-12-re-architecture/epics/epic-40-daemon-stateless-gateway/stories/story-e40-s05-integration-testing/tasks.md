# E40-S05 Task Breakdown

## T1. Build Mock Claude CLI Binary

- [ ] Create `e2e/gateway/fixtures/mock-claude.ts` — a Node.js script that accepts `--output-format stream-json` and `--resume` args
- [ ] Script reads from stdin, then emits a configurable sequence of stream-json events to stdout based on `MOCK_CLAUDE_SCENARIO` env var
- [ ] Scenarios: `happy_path` (emit assistant message + tool use + turn_complete), `crash` (exit code 1 after 2 events), `slow` (delay 500ms between events), `resume` (echo back the sessionId from `--resume`)
- [ ] Compile to `e2e/gateway/fixtures/mock-claude.js` with `esbuild` during test setup
- [ ] In gateway integration tests, set `CLAUDE_BINARY_PATH=e2e/gateway/fixtures/mock-claude.js` to override the default `claude` command

## T2. Integration Test Harness Setup

- [ ] Create `e2e/gateway/helpers/harness.ts` — starts api-server, gateway, and PostgreSQL in test mode
- [ ] `startGateway()` — spawns gateway process pointing to api-server callback URL with `MOCK_CLAUDE_SCENARIO` set
- [ ] `startApiServer()` — spawns api-server in test mode (uses test DB)
- [ ] `teardown()` — graceful shutdown of both processes, assert no orphan processes remain
- [ ] `createTestThread()` — helper to insert a thread + workspace + user directly into test DB for each test case
- [ ] Create `e2e/gateway/vitest.config.ts` with 60s timeout per test (agent execution is slow)

## T3. Happy Path Integration Test (Docker)

- [ ] Test: create a thread, dispatch a task via `POST /api/tasks/{id}/execute`, verify:
  - API server sends `POST /execute` to gateway
  - Gateway spawns mock Claude CLI with correct args
  - All events (assistant message, tool use, turn_complete) are delivered to `/api/daemon-event`
  - Thread messages are created in DB with correct content
  - Task status transitions to `completed` in DB
- [ ] Test: turn-based execution — POST a message to a thread, verify:
  - Turn status transitions `pending → running → complete`
  - Assistant reply stored as `threadMessage` in DB
  - `locked_by` released after turn completes

## T4. Session Resume Integration Test (Docker)

- [ ] Test: two sequential turns on same thread — verify second turn passes `--resume <sessionId>` where `sessionId` matches value from first turn's `turn_complete` event
- [ ] Test: `MOCK_CLAUDE_SCENARIO=resume` — verify mock echoes back correct `sessionId` and API stores it on the thread record

## T5. Failure Injection Tests

- [ ] Test (sandbox crash): kill the Docker container mid-execution using `docker kill <container>` — verify agent process exits, `error` event delivered, task/turn marked failed, container recreated on next execution
- [ ] Test (agent crash): use `MOCK_CLAUDE_SCENARIO=crash` — verify exit code is captured, `error` event delivered, task/turn marked failed, session removed from ProcessManager
- [ ] Test (gateway restart): start a task, kill the gateway process mid-execution, restart gateway — verify api-server's health check detects failure, in-flight tasks/turns are re-queued (via E39 retry logic), new execution succeeds after gateway comes back

## T6. Capacity and Rate Limiting Tests

- [ ] Test: send `maxSessions + 1` concurrent execution requests — verify `(maxSessions + 1)`th request gets `CAPACITY_EXCEEDED` with `retryAfterMs`
- [ ] Test: verify queue processor respects `CAPACITY_EXCEEDED` and re-queues the task with `retryAfter` set

## T7. E2B Integration Test (conditional)

- [ ] Wrap in `describe.skipIf(!process.env.E2B_API_KEY)` — only runs in CI with E2B credentials
- [ ] Test: dispatch execution to E2B sandbox (real E2B API call), verify events flow back correctly
- [ ] Add `E2B_API_KEY` to CI environment secrets documentation

---

Total Estimate: 3 days
