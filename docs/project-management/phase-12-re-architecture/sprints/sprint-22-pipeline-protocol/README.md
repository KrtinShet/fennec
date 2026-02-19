# Sprint 22 - Pipeline & Protocol

## Status: Planned

## Scope

- Sprint ID: SPR-22
- Duration: Weeks 43-44
- Goal: Build the context compilation pipeline as a first-class multi-stage system and begin the agent-agnostic protocol that decouples the daemon from Claude-specific formats.

## Committed Stories

| Story ID | Story                                                                                                                                        | Epic | Planned Window  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E41-S03  | [Extract Worker Process](../../epics/epic-41-domain-service-split/stories/story-e41-s03-extract-worker-process/tasks.md)                     | E41  | Week 43 Day 1-3 |
| E41-S04  | [Inter-Service Communication](../../epics/epic-41-domain-service-split/stories/story-e41-s04-inter-service-communication/tasks.md)           | E41  | Week 43 Day 3-5 |
| E41-S05  | [Service Health & Scaling](../../epics/epic-41-domain-service-split/stories/story-e41-s05-service-health-scaling/tasks.md)                   | E41  | Week 44 Day 1-2 |
| E42-S01  | [Design Pipeline Architecture](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s01-design-pipeline-architecture/tasks.md) | E42  | Week 43 Day 1-2 |
| E42-S02  | [Gather Stage](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s02-implement-gather-stage/tasks.md)                       | E42  | Week 43 Day 2-3 |
| E42-S03  | [Rank Stage](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s03-implement-rank-stage/tasks.md)                           | E42  | Week 43 Day 4-5 |
| E42-S04  | [Compress Stage](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s04-implement-compress-stage/tasks.md)                   | E42  | Week 44 Day 1-2 |
| E42-S05  | [Format Stage](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s05-implement-format-stage/tasks.md)                       | E42  | Week 44 Day 2-3 |
| E42-S06  | [Budget Stage](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s06-implement-budget-stage/tasks.md)                       | E42  | Week 44 Day 3-4 |
| E42-S07  | [Pipeline Metrics](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s07-pipeline-metrics-quality/tasks.md)                 | E42  | Week 44 Day 4-5 |
| E47-S01  | [Agent Protocol Types](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s01-agent-protocol-types/tasks.md)                      | E47  | Week 43 Day 1-2 |
| E47-S02  | [Claude CLI Adapter](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s02-claude-cli-adapter/tasks.md)                          | E47  | Week 43 Day 3-5 |

## Exit Criteria

- [ ] Worker process extracted (context compilation, cost calculation, webhook delivery)
- [ ] Inter-service communication operational via pg NOTIFY
- [ ] All 3 processes have independent health checks and graceful shutdown
- [ ] Context pipeline runs end-to-end: Gather → Rank → Compress → Format → Budget
- [ ] Each pipeline stage independently testable with metrics
- [ ] Agent protocol types defined with Zod schemas
- [ ] Claude CLI adapter translates stream-json to protocol events

## Detailed Plan

- [Execution Plan](./execution-plan.md)
