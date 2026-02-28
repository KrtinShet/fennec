# Sprint 2 — Orchestrator

## Status: Planned

## Scope

- Sprint ID: SPR-02
- Duration: Weeks 3-4
- Goal: Add intelligence to the orchestrator (adaptive replanning, follow-up tasks) and implement milestone validation pipeline.

## Committed Stories

| Story ID | Story | Epic | Planned Window |
|----------|-------|------|----------------|
| E01-S03 | [Skill Injection](../../epics/epic-01-skill-system/stories/story-e01-s03-skill-injection/tasks.md) | E01 | Week 3 Day 1-2 |
| E02-S02 | [Adaptive Replanning](../../epics/epic-02-orchestrator-intelligence/stories/story-e02-s02-adaptive-replanning/tasks.md) | E02 | Week 3 Day 2-5 |
| E02-S03 | [Follow-Up Tasks](../../epics/epic-02-orchestrator-intelligence/stories/story-e02-s03-follow-up-tasks/tasks.md) | E02 | Week 4 Day 1-2 |
| E03-S01 | [Milestone Schema](../../epics/epic-03-milestone-validation/stories/story-e03-s01-milestone-schema/tasks.md) | E03 | Week 3 Day 1-2 |
| E03-S02 | [Validation Runner](../../epics/epic-03-milestone-validation/stories/story-e03-s02-validation-runner/tasks.md) | E03 | Week 4 Day 2-5 |

## Exit Criteria

- [ ] Skills auto-injected into agent context based on task relevance
- [ ] Orchestrator brain makes LLM-driven decisions on failures
- [ ] Follow-up tasks can be created mid-mission
- [ ] Milestone lifecycle works (pending → executing → validating → passed/failed)
- [ ] Validation runner merges worktrees and runs build/test at milestone boundaries
- [ ] All new code builds and tests pass

## Detailed Plan

- [Execution Plan](./execution-plan.md)
