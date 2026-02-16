# E24-S04 Task Breakdown

## T1: Sprint Executor Service

- [ ] Create `apps/api/src/services/sprint-executor.ts` with a `startSprint()` function that accepts `{ db, sprintId, workspaceId }`
- [ ] On sprint start: update sprint status to `active`, set `startedAt` timestamp
- [ ] Query all tasks assigned to the sprint; partition into dependency-free (immediately dispatchable) and blocked (have unmet dependencies)
- [ ] Transition dependency-free tasks to `queued` status so the queue processor picks them up
- [ ] Leave blocked tasks in `blocked` status (they will be unblocked by E24-S03 cascade)
- [ ] Return `{ queuedCount, blockedCount, totalCount }` for the response

## T2: Sprint Auto-Completion

- [ ] Create a `checkSprintCompletion()` function in `sprint-executor.ts` that accepts `{ db, sprintId }`
- [ ] Query task statuses for the sprint: if ALL tasks are `completed` (or `cancelled`), auto-transition sprint to `completed` status with `completedAt` timestamp
- [ ] Call `checkSprintCompletion()` from the task cascade service (E24-S03) after each cascade event, since task completion is the trigger
- [ ] Also call it from `daemon-event.ts` after a task terminal event, as a secondary check
- [ ] Broadcast a sprint completion event via WebSocket when auto-completion triggers

## T3: Sprint Progress API

- [ ] Add `GET /api/sprints/:id/progress` route in `apps/api/src/routes/sprint.ts`
- [ ] Return `{ total, queued, in_progress, completed, failed, blocked }` task counts for the sprint
- [ ] Include `percentComplete` calculated as `completed / total * 100`
- [ ] Include `estimatedCompletionTime` if at least one task has completed (extrapolate from average task duration)
- [ ] Add corresponding service function `getSprintProgress()` in `apps/api/src/services/sprint.ts`

## T4: Sprint Start Route Wiring

- [ ] Add `POST /api/sprints/:id/start` route in `apps/api/src/routes/sprint.ts`
- [ ] Validate that the sprint exists and belongs to the authenticated user's workspace
- [ ] Validate that the sprint is in `planning` status (cannot start an already active or completed sprint)
- [ ] Call `startSprint()` from the executor service
- [ ] Broadcast a sprint started event via WebSocket
- [ ] Return the queue/blocked/total counts in the response

## T5: WebSocket Sprint Events

- [ ] Add sprint event types to the realtime broadcast: `sprint:started`, `sprint:progress`, `sprint:completed`
- [ ] Broadcast `sprint:progress` whenever a task within the sprint changes status (queued, in_progress, completed, failed)
- [ ] Include the updated progress counts in each broadcast payload
- [ ] Use the existing `broadcastSprintUpdate()` helper from `@fennec/realtime` or extend it

## T6: Testing

- [ ] Unit test `startSprint()` — verify dependency-free tasks are queued, blocked tasks remain blocked
- [ ] Unit test `checkSprintCompletion()` — all tasks completed triggers auto-completion, partial completion does not
- [ ] Unit test `getSprintProgress()` — correct counts for mixed task statuses
- [ ] Unit test sprint start route — validation (wrong status, wrong workspace)
- [ ] Integration test: start a sprint with 3 tasks (2 independent, 1 dependent) -> verify 2 are queued, 1 blocked -> complete both -> verify dependent is queued -> complete it -> verify sprint auto-completes

---

Total Estimate: 2.5 days
