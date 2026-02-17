# E31-S04 Task Breakdown

## T1. Fix daemon teardown

- [x] In `packages/daemon/src/daemon.ts`, remove the self-kill message during teardown
- [x] Handle cleanup directly: kill processes, flush buffers, then let runtime handle exit

## T2. Fix daemon shutdown

- [x] In `packages/daemon/src/runtime.ts`, replace `process.kill(-process.pid, "SIGKILL")` with `process.exit(0)` for graceful shutdown

## T3. Fix Unix socket listener

- [x] In `packages/daemon/src/runtime.ts`, register the `connection` handler once instead of rebinding on every disconnect
- [x] Handle per-socket lifecycle within each connection callback
- [x] Support multiple concurrent connections correctly

## T4. Fix message deduplication

- [x] In `apps/api/src/services/daemon-event.ts`, include `threadChatId` in the dedup key
- [x] New key format: `threadId:threadChatId:role:content`

## T5. Fix ClaudeAdapter temp files

- [x] In `packages/daemon/src/adapters/claude.ts`, change `_tmpFiles` from shared array to `Map<string, string[]>` keyed by threadChatId
- [x] Ensure `onProcessKilled` only cleans up temp files for the specific invocation

---

Total Estimate: 6 hours (1.5 days)
