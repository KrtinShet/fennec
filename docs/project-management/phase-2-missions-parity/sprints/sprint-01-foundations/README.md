# Sprint 1 — Foundations

## Status: Planned

## Scope

- Sprint ID: SPR-01
- Duration: Weeks 1-2
- Goal: Establish skill system, role definitions, model router, and mission engine — the building blocks everything else depends on.

## Committed Stories

| Story ID | Story | Epic | Planned Window |
|----------|-------|------|----------------|
| E01-S01 | [Skill Schema & Storage](../../epics/epic-01-skill-system/stories/story-e01-s01-skill-schema/tasks.md) | E01 | Week 1 Day 1-3 |
| E01-S02 | [Skill Discovery & Registry](../../epics/epic-01-skill-system/stories/story-e01-s02-skill-discovery/tasks.md) | E01 | Week 1 Day 3-5 |
| E05-S01 | [Role Definitions](../../epics/epic-05-multi-model-routing/stories/story-e05-s01-role-definitions/tasks.md) | E05 | Week 1 Day 1-2 |
| E05-S02 | [Model Router](../../epics/epic-05-multi-model-routing/stories/story-e05-s02-model-router/tasks.md) | E05 | Week 1 Day 3-5 |
| E02-S01 | [Mission Engine](../../epics/epic-02-orchestrator-intelligence/stories/story-e02-s01-mission-engine/tasks.md) | E02 | Week 2 Day 1-5 |

## Exit Criteria

- [ ] Skills can be parsed, stored, discovered, and listed via API/MCP
- [ ] Roles are defined and configurable per-project
- [ ] ModelRouter resolves role→plugin with merge chain
- [ ] MissionEngine creates missions from decomposition plans
- [ ] Missions dispatch tasks in milestone order with parallel execution within milestones
- [ ] All new code builds and tests pass

## Detailed Plan

- [Execution Plan](./execution-plan.md)
