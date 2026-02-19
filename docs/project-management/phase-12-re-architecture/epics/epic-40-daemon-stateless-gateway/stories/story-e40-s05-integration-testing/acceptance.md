# E40-S05 Acceptance Criteria

- [ ] Mock Claude CLI binary exists and emits correct `--output-format stream-json` events for each scenario
- [ ] Happy path Docker test: task execution completes end-to-end, messages stored in DB, task status = `completed`
- [ ] Happy path Docker test: turn execution completes, thread message stored, turn status = `complete`
- [ ] Session resume test: second turn passes `--resume <sessionId>` matching first turn's session
- [ ] Sandbox crash test: task/turn marked failed in DB, no orphan processes remain
- [ ] Agent crash test: error event delivered, session removed from ProcessManager, DB record reflects failure
- [ ] Gateway restart test: in-flight tasks re-queued, execution succeeds after gateway restarts
- [ ] Capacity test: `maxSessions + 1` concurrent requests — last one gets `CAPACITY_EXCEEDED`
- [ ] All tests run cleanly without orphan processes after teardown
- [ ] E2B tests are skipped gracefully when `E2B_API_KEY` is not set

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
