# E24-S04 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Starting a sprint queues dependency-free tasks

- [x] User clicks "Start Sprint" and all tasks with no dependencies immediately transition to `queued` status
- [x] Tasks with unmet dependencies remain in `blocked` status and are not prematurely dispatched
- [x] The sprint status transitions from `planning` to `active`
- [x] A WebSocket event notifies connected clients that the sprint has started

### AC2: Sprint auto-completes when all tasks finish

- [x] When the last task in a sprint reaches `completed` status, the sprint automatically transitions to `completed`
- [x] The `completedAt` timestamp is set on the sprint record
- [x] A WebSocket event notifies connected clients of sprint completion
- [x] If some tasks are `cancelled` and all remaining are `completed`, the sprint still auto-completes

### AC3: Sprint progress is queryable in real-time

- [x] `GET /api/sprints/:id/progress` returns accurate task counts broken down by status (queued, in_progress, completed, failed, blocked)
- [x] The response includes a `percentComplete` field reflecting current progress
- [x] WebSocket broadcasts deliver progress updates as tasks change status, without requiring frontend polling

### AC4: Sprint start validates preconditions

- [x] Attempting to start a sprint that is already `active` returns a 400 error
- [x] Attempting to start a sprint that is `completed` returns a 400 error
- [x] Attempting to start a sprint from a different workspace returns a 403 error
- [x] A sprint with zero tasks can be started (immediately auto-completes)
