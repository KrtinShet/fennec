# E31-S03 Task Breakdown

## T1. Add cross-processor coordination

- [x] Make TurnProcessor check thread lock before dispatching in `apps/api/src/services/turn-processor.ts`
- [x] Re-queue turn if thread is locked by queue processor to avoid racing

## T2. Fix turn creation

- [x] In `apps/api/src/services/thread-status.ts`, explicitly set turn `status: 'pending'` on creation
- [x] Inherit `model` from thread's `agentModel` setting instead of hardcoding `"sonnet"`
- [x] Fix `onAgentTurnComplete` to also inherit thread agent settings

## T3. Fix turn dispatch latency

- [x] In `apps/api/src/services/thread-status.ts`, trigger turn processor immediately when turn is created
- [x] Added `triggerImmediate()` method on TurnProcessor and call it from thread-status

## T4. Fix cascade logic

- [x] In `apps/api/src/services/daemon-event.ts`, only cascade when threadChatId is NOT a UUID (turn ID)
- [x] Check if `threadChatId` is actually a task ID before calling `cascadeFromCompletedTask`

---

Total Estimate: 8 hours (2 days)
