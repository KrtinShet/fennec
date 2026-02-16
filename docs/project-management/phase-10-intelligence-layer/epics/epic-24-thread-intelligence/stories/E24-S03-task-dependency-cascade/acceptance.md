# E24-S03 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Completing a task automatically unblocks its dependents

- [x] When task A completes and task B depends only on task A, task B transitions from `blocked` to `queued` within one queue poll cycle
- [x] When task A completes and task C depends on both task A and task D (still running), task C remains `blocked`
- [x] When task D subsequently completes, task C transitions to `queued`

### AC2: Queue processor only claims tasks with satisfied dependencies

- [x] A task with `dependsOn: ["task-a-id"]` is not claimed by the queue until task A has status `completed`
- [x] A task with `dependsOn: []` or `dependsOn: null` is immediately eligible for claiming
- [x] Tasks without any dependencies continue to work exactly as before (no regression)

### AC3: Failed tasks do not cascade

- [x] When a task fails, its dependent tasks remain in `blocked` status
- [x] A warning is logged identifying the failed task and the dependents that remain blocked
- [x] Retrying and completing the failed task triggers the cascade as normal

### AC4: Cascade is observable

- [x] Each cascade event is logged with the completed task ID, the list of newly unblocked task IDs, and a timestamp
- [x] The cascade does not silently swallow errors; any database failures during cascade are logged and do not crash the event handler
