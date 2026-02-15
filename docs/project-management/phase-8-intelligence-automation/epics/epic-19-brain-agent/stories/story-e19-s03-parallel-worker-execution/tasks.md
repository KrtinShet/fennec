# E19-S03: Tasks

## T1: Implement parallel task dispatch for independent tasks

- [x] Identify all tasks in a mission that have no mutual dependencies
- [x] Dispatch independent tasks simultaneously (up to concurrency limit)
- [x] Each dispatched task provisions its own sandbox environment
- [x] Track active task count against the workspace concurrency limit
- [x] Respect global and workspace-level concurrency settings

## T2: Each task gets its own sandbox + agent

- [x] Provision a separate sandbox for each parallel task
- [x] Clone the repository into each sandbox independently
- [x] Spawn a separate Claude Code agent for each task
- [x] Pass task-specific context (title, description, acceptance criteria) to each agent
- [x] Ensure sandboxes are isolated (no shared state between parallel tasks)

## T3: Implement task dependency resolution -- only dispatch when all blockers complete

- [x] Before dispatching a task, query all blocker tasks by ID
- [x] A task is dispatchable only if every blocker has status `complete`
- [x] When a task completes, scan the queue for tasks that were waiting on it
- [x] Dispatch newly-unblocked tasks immediately (up to concurrency limit)
- [x] Handle edge cases: blocker task failed, blocker task dismissed

## T4: Show parallel execution progress on dashboard (multiple active tasks)

- [x] Create `parallel-progress.tsx` showing all currently executing tasks
- [x] Display task title, status (running/queued/blocked), elapsed time, and agent model
- [x] Show dependency relationships visually (which tasks are blocking which)
- [x] Update progress in real-time via WebSocket events
- [x] Show completed tasks with checkmarks and cost summary
