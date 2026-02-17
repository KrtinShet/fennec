# E31-S04 Task Breakdown

## T1. Fix daemon teardown

- [ ] In `packages/daemon/src/daemon.ts:714-717`, remove the self-kill message during teardown
- [ ] Handle cleanup directly: kill processes, flush buffers, then exit
- [ ] Ensure `flushMessageBuffer` completes before process exits

## T2. Fix daemon shutdown

- [ ] In `packages/daemon/src/runtime.ts:95-96`, replace `process.kill(-process.pid, "SIGKILL")` with `process.exit(0)` for graceful shutdown
- [ ] Reserve SIGKILL of process group only for stuck processes after a timeout
- [ ] Add graceful shutdown sequence: stop accepting new work → finish current → flush → exit

## T3. Fix Unix socket listener

- [ ] In `packages/daemon/src/runtime.ts:152-163`, register the `connection` handler once instead of rebinding on every disconnect
- [ ] Handle per-socket lifecycle within each connection callback
- [ ] Support multiple concurrent connections correctly

## T4. Fix message deduplication

- [ ] In `apps/api/src/services/daemon-event.ts:39-48`, include `threadChatId` in the dedup key
- [ ] New key format: `threadId:threadChatId:role:content`
- [ ] Add test verifying same content in different turns is not deduplicated

## T5. Fix ClaudeAdapter temp files

- [ ] In `packages/daemon/src/adapters/claude.ts:21`, change `_tmpFiles` from shared array to `Map<string, string[]>` keyed by threadChatId
- [ ] Ensure `onProcessKilled` only cleans up temp files for the specific invocation

---

Total Estimate: 6 hours (1.5 days)
