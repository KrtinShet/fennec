# E19-S03: Tasks

## T1: Implement parallel task dispatch for independent tasks

- [ ] Identify all tasks in a mission that have no mutual dependencies
- [ ] Dispatch independent tasks simultaneously (up to concurrency limit)
- [ ] Each dispatched task provisions its own sandbox environment
- [ ] Track active task count against the workspace concurrency limit
- [ ] Respect global and workspace-level concurrency settings

## T2: Each task gets its own sandbox + agent

- [ ] Provision a separate sandbox for each parallel task
- [ ] Clone the repository into each sandbox independently
- [ ] Spawn a separate Claude Code agent for each task
- [ ] Pass task-specific context (title, description, acceptance criteria) to each agent
- [ ] Ensure sandboxes are isolated (no shared state between parallel tasks)

## T3: Implement task dependency resolution -- only dispatch when all blockers complete

- [ ] Before dispatching a task, query all blocker tasks by ID
- [ ] A task is dispatchable only if every blocker has status `complete`
- [ ] When a task completes, scan the queue for tasks that were waiting on it
- [ ] Dispatch newly-unblocked tasks immediately (up to concurrency limit)
- [ ] Handle edge cases: blocker task failed, blocker task dismissed

## T4: Show parallel execution progress on dashboard (multiple active tasks)

- [ ] Create `parallel-progress.tsx` showing all currently executing tasks
- [ ] Display task title, status (running/queued/blocked), elapsed time, and agent model
- [ ] Show dependency relationships visually (which tasks are blocking which)
- [ ] Update progress in real-time via WebSocket events
- [ ] Show completed tasks with checkmarks and cost summary
