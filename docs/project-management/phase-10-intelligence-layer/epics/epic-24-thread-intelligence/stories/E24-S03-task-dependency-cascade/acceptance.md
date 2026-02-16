# E24-S03 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Completing a task automatically unblocks its dependents

- [ ] When task A completes and task B depends only on task A, task B transitions from `blocked` to `queued` within one queue poll cycle
- [ ] When task A completes and task C depends on both task A and task D (still running), task C remains `blocked`
- [ ] When task D subsequently completes, task C transitions to `queued`

### AC2: Queue processor only claims tasks with satisfied dependencies

- [ ] A task with `dependsOn: ["task-a-id"]` is not claimed by the queue until task A has status `completed`
- [ ] A task with `dependsOn: []` or `dependsOn: null` is immediately eligible for claiming
- [ ] Tasks without any dependencies continue to work exactly as before (no regression)

### AC3: Failed tasks do not cascade

- [ ] When a task fails, its dependent tasks remain in `blocked` status
- [ ] A warning is logged identifying the failed task and the dependents that remain blocked
- [ ] Retrying and completing the failed task triggers the cascade as normal

### AC4: Cascade is observable

- [ ] Each cascade event is logged with the completed task ID, the list of newly unblocked task IDs, and a timestamp
- [ ] The cascade does not silently swallow errors; any database failures during cascade are logged and do not crash the event handler
