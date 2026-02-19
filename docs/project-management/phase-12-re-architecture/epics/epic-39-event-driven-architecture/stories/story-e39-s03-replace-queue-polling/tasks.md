# E39-S03 Task Breakdown

## T1. Refactor `TurnProcessor` to event-driven

- [x] In `apps/api/src/services/turn-processor.ts`, add `private unsubscribe: (() => void) | null = null` field
- [x] In `start()` method (currently sets up `setInterval` at line ~51), replace `setInterval` call with:
  1. `this.unsubscribe = eventBus.subscribeFromPg(channelFor('turn_created'), (event) => this.handleTurnCreated(event))`
  2. Keep a fallback safety poll: `this.timer = setInterval(() => this.tick(), 30_000)` (change from 2000ms to 30_000ms)
  3. Call `void this.tick()` immediately on start for any turns already pending
- [x] Implement `handleTurnCreated(event: TurnCreatedEvent): void` — calls `void this.processWorkspace(event.payload.workspaceId)` directly (skip the full workspace scan)
- [x] In `stop()` method, call `this.unsubscribe?.()` before clearing the timer
- [x] Update `DEFAULT_POLL_INTERVAL_MS` constant from `2000` to `30_000`
- [x] Remove `triggerImmediate()` method — callers should publish `turn_created` event instead

## T2. Refactor `QueueProcessor` to event-driven

- [x] In `apps/api/src/services/queue.ts`, find the `QueueProcessor` class (or `startQueueProcessor` function) that uses `setInterval`
- [x] Add `eventBus.subscribeFromPg(channelFor('task_queued'), async (event) => { await this.processWorkspace(event.payload.workspaceId) })` in `start()`
- [x] Change fallback `setInterval` from `DEFAULT_POLL_INTERVAL_MS = 2000` to `30_000`
- [x] Ensure `processWorkspace()` is idempotent — if it's already processing a workspace, the new call should be a no-op (use the existing `processing` flag pattern from turn-processor.ts line ~69)

## T3. Update sandbox manager to react to `execution_complete`

- [x] In `apps/api/src/services/sandbox-manager.ts`, add `initSandboxEventListeners(eventBus: IEventBus): void` function
- [x] Subscribe to `execution_complete` events: when received, call `updateSandboxStatus({ db, executionContextId: event.payload.executionContextId, sandboxStatus: event.payload.sandboxStatus })`
- [x] Subscribe to `sandbox_status_changed` events from the daemon side: update `execution_context.sandboxStatus` and `bootingSubstatus` in real-time without the sandbox manager having to poll
- [x] Call `initSandboxEventListeners(eventBus)` from `apps/api/src/index.ts` during startup

## T4. Publish `execution_complete` event from daemon-event service

- [x] In `apps/api/src/services/daemon-event.ts`, in `onAgentTurnComplete()` or equivalent completion handler, after updating task/thread status, publish: `eventBus.publish({ type: 'execution_complete', payload: { executionContextId, sandboxStatus: 'hibernated' } })`
- [x] In the daemon-event service's sandbox status update path (where `bootingSubstatus` gets written to DB), also publish `sandbox_status_changed` event so clients get real-time booting progress

## T5. Add timing measurement to verify latency improvement

- [x] In `handleTurnCreated()`, add `console.log('[turn-processor] Turn picked up from event in ${Date.now() - event.publishedAt}ms')` (add `publishedAt: number` to `TurnCreatedEvent` payload)
- [x] In `handleTaskQueued()`, add equivalent timing log
- [x] Verify in logs that event → processing latency is under 200ms (compared to up to 2000ms before)

## T6. Write integration test for event-driven turn flow

- [x] Create `apps/api/src/__tests__/event-driven-turn.test.ts`
- [x] Use LocalEventBus (real in-process implementation, not a mock) to test event flow
- [x] Test: publish `turn_created` event, verify subscriber receives within 50ms
- [x] Test: publish `task_queued` event, verify subscriber receives within 50ms
- [x] Test: verify unsubscribe stops event delivery
- [x] Test: verify execution_complete and sandbox_status_changed events flow correctly
- [x] Test: verify rapid sequential events are not dropped

---

Total Estimate: 2 days
