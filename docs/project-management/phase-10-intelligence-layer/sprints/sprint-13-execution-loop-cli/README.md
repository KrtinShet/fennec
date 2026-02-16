# Sprint 13 - Execution Loop & CLI

| Field        | Value                                                           |
| ------------ | --------------------------------------------------------------- |
| **Status**   | Not Started                                                     |
| **Duration** | Weeks 3-4                                                       |
| **Phase**    | [Phase 10 - Intelligence Layer & Grand Launch](../../README.md) |

## Sprint Goal

Complete the intelligence execution loop with task dependency cascade and sprint lifecycle automation. Ship the `fennec launch` CLI command for interactive local harness sessions with full Fennec context.

## Committed Stories

| Story   | Name                                                                                                                 | Epic | Schedule        | Status      |
| ------- | -------------------------------------------------------------------------------------------------------------------- | ---- | --------------- | ----------- |
| E24-S03 | [Task Dependency Cascade](../../epics/epic-24-thread-intelligence/stories/E24-S03-task-dependency-cascade/README.md) | E24  | Week 3, Day 1-3 | Not Started |
| E24-S04 | [Sprint Lifecycle Automation](../../epics/epic-24-thread-intelligence/stories/E24-S04-sprint-lifecycle/README.md)    | E24  | Week 3, Day 3-5 | Not Started |
| E25-S02 | [fennec launch Command](../../epics/epic-25-cli-harness-launcher/stories/E25-S02-fennec-launch/README.md)            | E25  | Week 4, Day 1-4 | Not Started |
| E25-S03 | [Harness Selector Alignment](../../epics/epic-25-cli-harness-launcher/stories/E25-S03-harness-selector/README.md)    | E25  | Week 4, Day 4-5 | Not Started |

## Dependencies

- Sprint 12 completed (context compiler, dynamic system prompts, harness detection, settings API)
- Daemon execution pipeline operational
- Task state machine from Phase 8

## Exit Criteria

- [ ] Completed tasks auto-cascade to unblock dependent tasks
- [ ] Queue processor only claims tasks with all dependencies completed
- [ ] Failed tasks are handled gracefully (mark failed, notify thread, don't block siblings)
- [ ] Sprints auto-complete when all tasks reach terminal status
- [ ] Sprint progress API returns real-time task status breakdown
- [ ] `fennec launch claude` spawns interactive Claude Code with TTY passthrough
- [ ] Harness session includes Fennec context (workspace, project, active thread)
- [ ] Post-session sync pushes harness outputs back to Fennec
- [ ] Harness selector in web UI aligns with `fennec launch` harness options

## Risks & Mitigations

| Risk                                        | Impact | Mitigation                                                                               |
| ------------------------------------------- | ------ | ---------------------------------------------------------------------------------------- |
| TTY passthrough complexity across platforms | High   | Start with macOS/Linux, defer Windows; use `child_process.spawn` with `stdio: 'inherit'` |
| Cascade loops from circular dependencies    | Low    | DAG validation already exists in brain-agent.ts; add runtime cycle detection guard       |
