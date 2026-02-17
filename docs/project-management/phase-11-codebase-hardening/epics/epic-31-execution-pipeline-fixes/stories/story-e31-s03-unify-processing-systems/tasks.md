# E31-S03 Task Breakdown

## T1. Add cross-processor coordination

- [ ] Make TurnProcessor check/acquire thread lock before dispatching, same as ThreadQueueProcessor in `apps/api/src/services/turn-processor.ts`
- [ ] Ensure neither processor can dispatch to the same thread simultaneously
- [ ] Add concurrency awareness: each processor should know about the other's active processes

## T2. Fix turn creation

- [ ] In `apps/api/src/services/thread-status.ts:217-234`, explicitly set turn `status: 'pending'` on creation
- [ ] Inherit `permissionMode` and `model` from thread's agent settings instead of hardcoding `"plan"` and `"sonnet"`
- [ ] Fix `onAgentTurnComplete` at line 100-108 to also inherit thread agent settings

## T3. Fix turn dispatch latency

- [ ] In `apps/api/src/services/thread-status.ts:83-115`, trigger turn processor immediately when queued messages exist instead of waiting for 2s polling cycle
- [ ] Or dispatch directly to daemon from `onAgentTurnComplete`

## T4. Fix cascade logic

- [ ] In `apps/api/src/services/daemon-event.ts:253-270`, only cascade when event comes from task-based execution
- [ ] Check if `threadChatId` is actually a task ID before calling `cascadeFromCompletedTask`
- [ ] Extract shared `resolveRepoCredentials` logic from both queue.ts and turn-processor.ts into a shared utility

---

Total Estimate: 8 hours (2 days)
