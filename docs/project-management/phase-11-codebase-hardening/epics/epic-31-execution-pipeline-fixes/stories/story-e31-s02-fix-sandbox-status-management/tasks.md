# E31-S02 Task Breakdown

## T1. Fix sandbox status on completion

- [x] In `apps/api/src/services/daemon-event.ts`, do NOT set `sandboxStatus` to "stopped" on successful completion
- [x] Only set to "error" when sandbox encounters an error; sandbox stays "running" on success

## T2. Fix daemon health check

- [x] Rewrite `waitForDaemonReady` in `packages/sandbox/src/daemon.ts` to probe Unix socket instead of HTTP port 7832

## T3. Fix daemon message sending

- [x] Rewrite `sendMessageToDaemon` in `packages/sandbox/src/daemon.ts` to use Unix socket protocol
- [x] Remove dead HTTP-based implementation
- [x] Use unique message ID with random suffix for temp file uniqueness

## T4. Wire daemon deployment into provisioning

- [ ] Call `installDaemon` and `startDaemon` from `getOrCreateSandboxForThread` (deferred — requires daemon bundle path configuration)

---

Total Estimate: 6 hours (1.5 days)
