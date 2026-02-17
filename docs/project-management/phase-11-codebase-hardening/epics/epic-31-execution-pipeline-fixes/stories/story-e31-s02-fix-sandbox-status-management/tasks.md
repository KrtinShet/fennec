# E31-S02 Task Breakdown

## T1. Fix sandbox status on completion

- [ ] In `apps/api/src/services/daemon-event.ts:203`, do NOT set `sandboxStatus` to "stopped" on successful completion
- [ ] Only set to "stopped" when sandbox is actually being torn down
- [ ] Add test verifying sandbox remains "running" after successful task completion

## T2. Fix daemon health check

- [ ] Rewrite `waitForDaemonReady` in `packages/sandbox/src/daemon.ts:91` to probe Unix socket instead of HTTP port 7832
- [ ] Or add HTTP health endpoint to daemon and keep the existing check
- [ ] Add test for health check mechanism

## T3. Fix daemon message sending

- [ ] Rewrite `sendMessageToDaemon` in `packages/sandbox/src/daemon.ts:135-157` to use Unix socket protocol
- [ ] Remove dead HTTP-based implementation
- [ ] Use UUID or random suffix for temp file uniqueness instead of `Date.now()`

## T4. Wire daemon deployment into provisioning

- [ ] Call `installDaemon` and `startDaemon` from `getOrCreateSandboxForThread` in `apps/api/src/services/sandbox-manager.ts`
- [ ] Or document that daemon is pre-installed in sandbox image and verify this is the case

---

Total Estimate: 6 hours (1.5 days)
