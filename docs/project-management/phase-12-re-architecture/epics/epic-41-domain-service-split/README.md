# E41 - Domain Service Split

Split the monolithic Hono API into three independently deployable processes that share the same PostgreSQL database. The API server handles CRUD and user-facing endpoints. The execution engine owns queue processing, turn processing, and sandbox management. The worker handles CPU-heavy background work (context compilation, cost calculation, webhook delivery).

## Priority

HIGH — Enables independent scaling, reduces latency spikes from context compilation blocking the API, and creates a clear boundary between user-facing and agent-facing code.

## Dependencies

- E39 (Event-Driven Architecture) — pg LISTEN/NOTIFY is the primary IPC mechanism between processes
- E40 (Daemon as Stateless Gateway) — execution engine must coordinate with daemon gateway, not embed it
- E38-S02 (execution model separation) — clean task/turn split required before extracting execution engine

## Sprint Coverage

- Sprint 21-22

## Stories

| Story ID | Story                                                                                                          | Sprint       | Planned Window  | Status      |
| -------- | -------------------------------------------------------------------------------------------------------------- | ------------ | --------------- | ----------- |
| E41-S01  | [Design Service Boundary Architecture](./stories/story-e41-s01-design-service-boundary-architecture/README.md) | Sprint 21    | Week 42 Day 1-2 | Not Started |
| E41-S02  | [Extract Execution Engine](./stories/story-e41-s02-extract-execution-engine/README.md)                         | Sprint 21-22 | Week 42 Day 3-5 | Not Started |
| E41-S03  | [Extract Worker Process](./stories/story-e41-s03-extract-worker-process/README.md)                             | Sprint 22    | Week 43 Day 1-3 | Not Started |
| E41-S04  | [Inter-Service Communication](./stories/story-e41-s04-inter-service-communication/README.md)                   | Sprint 22    | Week 43 Day 2-4 | Not Started |
| E41-S05  | [Service Health & Scaling](./stories/story-e41-s05-service-health-scaling/README.md)                           | Sprint 22    | Week 43 Day 4-5 | Not Started |

## Progress Snapshot

- [ ] E41-S01 Design Service Boundary Architecture
- [ ] E41-S02 Extract Execution Engine
- [ ] E41-S03 Extract Worker Process
- [ ] E41-S04 Inter-Service Communication
- [ ] E41-S05 Service Health & Scaling

## Story Folder

- [Story Index](./stories/README.md)
