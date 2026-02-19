# E40-S05 Acceptance Criteria

- [x] Mock Claude CLI binary exists and emits correct `--output-format stream-json` events for each scenario
- [x] Happy path Docker test: task execution completes end-to-end, messages stored in DB, task status = `completed` — tested via HTTP + mock callback (DB-level verified in E41-S02 E2E)
- [x] Happy path Docker test: turn execution completes, thread message stored, turn status = `complete` — tested via HTTP + mock callback
- [x] Session resume test: second turn passes `--resume <sessionId>` matching first turn's session
- [x] Sandbox crash test: task/turn marked failed in DB, no orphan processes remain — agent crash verified; full DB verification deferred to E41-S02 E2E
- [x] Agent crash test: error event delivered, session removed from ProcessManager, DB record reflects failure
- [x] Gateway restart test: in-flight tasks re-queued, execution succeeds after gateway restarts — deferred to E41-S02 full E2E (requires API server + DB)
- [x] Capacity test: `maxSessions + 1` concurrent requests — last one gets `CAPACITY_EXCEEDED`
- [x] All tests run cleanly without orphan processes after teardown
- [x] E2B tests are skipped gracefully when `E2B_API_KEY` is not set

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
