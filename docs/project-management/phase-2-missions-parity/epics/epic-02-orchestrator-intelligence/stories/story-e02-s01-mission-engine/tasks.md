# E02-S01 Task Breakdown

## T1. Database Schema

- [ ] Add `missions` table: id, projectId, title, intent (original user intent), strategy, status (planning|approved|executing|paused|validating|completed|failed), groupId (FK to task_groups), config (jsonb — model roles, max concurrency, milestone interval), progress (jsonb — completedTasks, totalTasks, currentMilestone), startedAt, completedAt, createdAt, updatedAt
- [ ] Add `mission_milestones` table: id, missionId, index (order), title, status (pending|executing|validating|passed|failed), taskIds (jsonb — task IDs in this milestone), validationResult (jsonb), startedAt, completedAt, createdAt
- [ ] Add `mission_events` table: id, missionId, type (task_started|task_completed|task_failed|milestone_reached|replan|intervention|error), payload (jsonb), createdAt
- [ ] Run drizzle-kit generate + push

## T2. Mission Store

- [ ] Create `apps/daemon/src/stores/mission-store.ts`
- [ ] Implement: create, get, list (by projectId, status), update, addMilestone, updateMilestone, addEvent
- [ ] `getWithTasks(missionId)`: Returns mission + all tasks + milestones
- [ ] `getActiveMissions()`: Returns missions in executing|validating status

## T3. Mission Engine Service

- [ ] Create `apps/daemon/src/services/mission-engine.ts`
- [ ] `MissionEngine` class with constructor(taskExecutor, scheduler, missionStore, taskStore, eventBus, skillRegistry)
- [ ] `startMission(missionId)`: Transition approved → executing, begin dispatching tasks
- [ ] `pauseMission(missionId)`: Freeze execution, stop dispatching new tasks
- [ ] `resumeMission(missionId)`: Resume from pause point
- [ ] `cancelMission(missionId)`: Kill running agents, mark failed
- [ ] Internal `tick()` loop (10s interval):
  - Check running tasks for completion/failure
  - Dispatch next ready tasks (respecting dependencies + concurrency limit)
  - Check milestone boundaries (all tasks in milestone complete → trigger validation)
  - Update mission progress
- [ ] `onTaskCompleted(taskId)`: Update mission progress, check if milestone reached
- [ ] `onTaskFailed(taskId)`: Decide retry vs escalate vs pause (uses LLM for decision)

## T4. Milestone Boundaries

- [ ] When creating mission from decomposition plan, auto-create milestones:
  - Group tasks by parallelGroup from DecompositionPlan
  - Each parallelGroup becomes a milestone
  - Tasks within a milestone execute in parallel; milestones execute sequentially
- [ ] At milestone boundary: all tasks must be complete before next milestone starts
- [ ] Milestone validation triggers (wired in E03)

## T5. Integration with Decompose→Approve Flow

- [ ] Modify `TaskDecomposer.approve()` to also create a Mission record
- [ ] Link mission to task group
- [ ] After approval, user can `POST /api/missions/:id/start` to begin execution
- [ ] Or auto-start if `autoStart: true` in mission config

## T6. API Routes

- [ ] Create `apps/daemon/src/routes/missions.ts`
- [ ] `GET /api/missions` — List missions (?projectId, ?status)
- [ ] `GET /api/missions/:id` — Get mission with tasks + milestones
- [ ] `POST /api/missions/:id/start` — Start executing
- [ ] `POST /api/missions/:id/pause` — Pause execution
- [ ] `POST /api/missions/:id/resume` — Resume execution
- [ ] `DELETE /api/missions/:id` — Cancel mission
- [ ] `GET /api/missions/:id/events` — Mission event log
- [ ] Mount in daemon server.ts
- [ ] Wire MCP: missions.list, missions.get, missions.start, missions.pause, etc.

## T7. EventBus Integration

- [ ] Emit `mission.started`, `mission.paused`, `mission.resumed`, `mission.completed`, `mission.failed`
- [ ] Emit `mission.milestone.reached`, `mission.milestone.validated`
- [ ] Listen for `task.completed`, `task.failed` events to drive engine state
- [ ] Persist mission events to mission_events table

## T8. Tests

- [ ] Unit tests for milestone grouping from decomposition plan
- [ ] Unit tests for tick() loop logic (dispatch ready tasks, respect concurrency)
- [ ] Unit tests for mission state transitions
- [ ] Integration test: create mission → start → tasks execute → milestones progress → complete
- [ ] Integration test: task failure → retry → eventual success

---

Total Estimate: 3-4 days
