# Sprint 13 - Execution Plan

## Week 3: Task Cascade & Sprint Lifecycle

### Day 1-3: Task Dependency Cascade (E24-S03)

1. **Create cascade service** — `apps/api/src/services/task-cascade.ts` — Given a completed task ID, finds all tasks where `dependencies` includes this task, checks if all their dependencies are now completed, transitions newly-unblocked tasks to "queued"
2. **Hook cascade into daemon-event** — After `daemon-event.ts` processes a terminal event (type: "result") for a task execution, call `cascadeFromCompletedTask()` to unblock dependents
3. **Dependency-aware queue claiming** — Modify `queue.ts` `claimTasks()` to only claim tasks whose dependency task IDs all have status "completed" (adds WHERE clause to the existing query)
4. **Failed task handling** — When a task fails (max retries exceeded or agent error), mark as "failed", insert thread message with error details, but don't block sibling tasks (only block direct dependents)
5. **WebSocket cascade events** — Broadcast task status changes during cascade so frontend updates in real-time
6. **Cascade testing** — Integration tests: task A completes → task B (depends on A) auto-queued → task C (depends on A+B) stays blocked until B completes

### Day 3-5: Sprint Lifecycle Automation (E24-S04)

7. **Sprint executor service** — `apps/api/src/services/sprint-executor.ts` — `startSprintExecution()` gets all sprint tasks, queues those with no unmet dependencies
8. **Wire sprint start route** — `POST /sprints/:id/start` calls `startSprintExecution()` after existing `startSprint()`
9. **Auto-completion detection** — After each task status change (via cascade service), check if all tasks in the sprint are terminal (completed/failed). If so, auto-complete the sprint
10. **Sprint completion message** — Insert a summary message in the thread: task pass/fail breakdown, total cost, duration
11. **Sprint progress API** — `GET /sprints/:id/progress` returns task counts by status, completion percentage, total cost
12. **Sprint lifecycle testing** — Tests: sprint start → tasks queued → tasks complete → sprint auto-completes

## Week 4: CLI Harness Launcher

### Day 1-4: fennec launch Command (E25-S02)

13. **Scaffold `fennec launch` command** — Commander command at `apps/cli/src/commands/launch.ts` with `<harness>` positional arg and `--project`, `--thread`, `--workspace` flags
14. **Context resolution** — Resolve workspace/project/thread from flags or auto-detect from current directory (`.fennec` config file or git remote matching)
15. **Context injection** — Generate a temporary CLAUDE.md (or equivalent per harness) with Fennec context: workspace info, project details, active thread summary, relevant skills
16. **TTY passthrough spawn** — Spawn the harness CLI process with `stdio: 'inherit'` for full interactive control. Handle SIGINT/SIGTERM gracefully
17. **Post-session sync** — After harness process exits, detect changes (git diff), prompt user to sync back to Fennec (create thread message with summary, update task if applicable)
18. **Session telemetry** — Record session metadata (harness, duration, project, thread) to Fennec API for workspace analytics

### Day 4-5: Harness Selector Alignment (E25-S03)

19. **Sync harness registry with web UI** — API endpoint `GET /api/harnesses` that returns available harnesses from the registry
20. **Update web harness selector** — Thread/task UI harness dropdown pulls from API instead of hardcoded list
21. **Harness preference persistence** — Save user's preferred harness per workspace in settings
22. **Harness capability matching** — When selecting a harness for a task, filter to harnesses that support the task's requirements

## Integration & Testing

23. **Cascade integration tests** — Full flow: task completes → cascade unblocks dependents → sprint auto-completes
24. **CLI launch tests** — Test context resolution, context injection file generation, and post-session sync detection
25. **Manual E2E** — Create tasks with dependencies via MCP tools or API → execute → cascade → sprint completion
