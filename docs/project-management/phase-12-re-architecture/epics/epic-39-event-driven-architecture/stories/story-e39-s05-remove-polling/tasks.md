# E39-S05 Task Breakdown

## T1. Full codebase polling audit

- [ ] Run: `grep -rn "setInterval\|setTimeout" apps/api/src/ packages/ --include="*.ts" | grep -v ".test.ts" | grep -v "node_modules"` — record every match
- [ ] Run: `grep -rn "refetchInterval" apps/web/src/ --include="*.ts"` — should return 0 results after E39-S04; if not, record remaining
- [ ] Run: `grep -rn "pollInterval\|polling\|poll(" apps/ packages/ --include="*.ts"` — broader search for poll-named patterns
- [ ] Categorize each finding:
  - **Safety poll**: 30s fallback in `TurnProcessor` and `QueueProcessor` — KEEP, document as intentional
  - **Retry delay**: `RETRY_DELAYS_MS` `setTimeout` in turn-processor and queue — KEEP, this is retry logic not polling
  - **Residual poll**: any interval shorter than 30s not explicitly kept — must be converted or removed
  - **Daemon polling**: any polling inside `packages/daemon/` — evaluate

## T2. Convert any residual API polling

- [ ] For each finding categorized as "residual poll" in T1 that is in `apps/api/src/`:
  - Identify which event type could trigger it instead
  - Add the appropriate `eventBus.subscribe()` call
  - Reduce or remove the `setInterval` fallback
- [ ] Check `apps/api/src/services/task-cascade.ts` — if it polls for dependent task completion, convert to `task_status_changed` event subscription
- [ ] Check `apps/api/src/services/sprint-executor.ts` — if it polls sprint/task status, convert to event subscription

## T3. Convert any residual daemon polling

- [ ] Read `packages/daemon/src/` — check if the daemon process polls for new tasks or messages (it likely writes to a Unix socket and receives them, but verify)
- [ ] If daemon has any `setInterval` polling, evaluate converting to event-driven: either the API pushes via Unix socket (already done via `writeToUnixSocket`) or the daemon subscribes to pg LISTEN directly (simpler if daemon has DB access)
- [ ] Document daemon's event handling model in the completion report

## T4. Verify CLI has no polling

- [ ] Read `apps/cli/src/` — check if CLI has any polling loops for task/thread status
- [ ] CLI may legitimately poll for status updates since it's a short-lived process — document as acceptable if found

## T5. Run performance benchmark

- [ ] Before cleanup: enable pg `log_min_duration_statement = 0` on dev DB, run the app idle for 2 minutes, count `SELECT` queries in pg log — record count
- [ ] After cleanup: repeat same measurement — record count
- [ ] Measure CPU usage via `top` or `htop` before vs. after (idle state)
- [ ] Calculate: reduction in queries per minute, reduction in CPU% at idle
- [ ] Document in `event-driven-completion-report.md`: before/after numbers, % improvement

## T6. Verify E2E: full message round-trip is event-driven

- [ ] Send a message in the Fennec UI
- [ ] Open browser DevTools → Network tab → filter to WebSocket frames
- [ ] Verify the flow: user message → `POST /dispatch` → `turn_created` event → turn processed → `daemon_message` events streamed → `turn_completed` event → `query_invalidation` pushed to client → React Query refetches messages
- [ ] Capture a screenshot of the WebSocket frames showing the event-driven flow
- [ ] Verify entire flow (message sent → UI updated) completes in under 500ms for a simple response

## T7. Write completion report

- [ ] Create `docs/project-management/phase-12-re-architecture/epics/epic-39-event-driven-architecture/event-driven-completion-report.md`
- [ ] Include: list of all polling patterns removed, list of intentionally kept polls (with justification), performance benchmark results (before/after), remaining TODOs if any
- [ ] Update `docs/SELF-HOSTING-ROADMAP.md` to note E39 as complete and what it unlocked

---

Total Estimate: 2 days
