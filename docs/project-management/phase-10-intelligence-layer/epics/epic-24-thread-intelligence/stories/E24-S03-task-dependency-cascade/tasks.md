# E24-S03 Task Breakdown

## T1: Task Cascade Service

- [x] Create `apps/api/src/services/task-cascade.ts` with a `cascadeAfterCompletion()` function that accepts `{ db, completedTaskId, threadId }`
- [x] Query all tasks in the same sprint/project that have `dependsOn` containing the completed task ID
- [x] For each dependent task, check if ALL of its dependencies are now in `completed` status
- [x] If all dependencies are met, update the task status from `blocked` to `queued` so the queue processor picks it up
- [x] Return a list of newly unblocked task IDs for logging/observability
- [x] Add type definitions (`CascadeResult`) in `apps/api/src/services/types.ts`

## T2: Wire Cascade into Daemon Event Handler

- [x] In `apps/api/src/services/daemon-event.ts`, after processing a terminal event (task completed successfully), call `cascadeAfterCompletion()`
- [x] Only trigger cascade for task-type threads (not regular conversation threads)
- [x] Determine task completion by checking the thread's associated task and the daemon event type (e.g., `result` event with exit code 0)
- [x] Log cascade results: how many tasks were unblocked, their IDs

## T3: Dependency-Aware Queue Claiming

- [x] In `apps/api/src/services/queue.ts`, modify the task claiming query to add a WHERE clause: only claim tasks whose `dependsOn` array is empty OR all referenced task IDs have status `completed`
- [x] Use a subquery or JOIN to verify dependency completion in a single atomic query
- [x] Add an index on `task.dependsOn` if not already present (check schema in `packages/db`)
- [x] Handle edge case: task with `dependsOn: null` or `dependsOn: []` should be immediately claimable

## T4: Failed Task Handling

- [x] When a task fails (daemon event with error/non-zero exit), do NOT cascade its dependents
- [x] Update dependent tasks to a `blocked_by_failure` status (or leave as `blocked` with a metadata note)
- [x] Provide a mechanism to retry the failed task, which re-triggers cascade on success
- [x] Log a warning when a failed task has dependents that remain blocked

## T5: Skill-Configurable Review

- [x] Document the pattern: AI review of completed work is NOT a hardcoded pipeline step; instead, a workspace skill can instruct the agent to self-review output before marking completion
- [x] Ensure the context compiler (E24-S01) can include review instructions via skills (e.g., a skill that says "After completing your task, review the diff and verify acceptance criteria before signaling completion")
- [x] No new service code needed for this; it is purely a skill content concern

## T6: Testing

- [x] Unit test `cascadeAfterCompletion()` — single dependency met, multiple dependencies (partial and full), no dependents
- [x] Unit test dependency-aware queue claiming — blocked task not claimed, unblocked task claimed
- [x] Unit test failed task handling — dependents remain blocked on failure
- [x] Integration test: complete task A (which task B depends on) -> verify task B transitions to `queued`
- [x] Edge case test: circular dependency detection (should not infinite loop)

---

Total Estimate: 3 days
