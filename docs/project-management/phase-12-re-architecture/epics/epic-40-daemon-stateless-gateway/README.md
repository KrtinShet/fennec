# E40 - Daemon as Stateless Gateway

Extract the daemon from inside the sandbox and run it as an external orchestration service. Sandboxes become pure execution environments (filesystem + shell). The daemon gateway receives execution requests from the API server, manages agent processes externally, and streams results back.

## Priority

HIGH — Prerequisite for independent daemon scaling and multi-runtime support (E42). Blocks E41-S02 (execution engine extract).

## Dependencies

- E39 (Event-Driven Architecture) — pg LISTEN/NOTIFY channels used to trigger gateway dispatch
- E38-S02 (execution model separation) — clean task/turn split makes gateway routing straightforward

## Sprint Coverage

- Sprint 21

## Stories

| Story ID | Story                                                                                                                 | Sprint    | Planned Window  | Status      |
| -------- | --------------------------------------------------------------------------------------------------------------------- | --------- | --------------- | ----------- |
| E40-S01  | [Design Stateless Daemon Gateway Architecture](./stories/story-e40-s01-design-stateless-daemon-gateway/README.md)     | Sprint 21 | Week 41 Day 1-2 | Done        |
| E40-S02  | [Implement Daemon Gateway Service](./stories/story-e40-s02-implement-daemon-gateway-service/README.md)                | Sprint 21 | Week 41 Day 2-4 | Done        |
| E40-S03  | [Refactor Sandbox to Pure Execution Environment](./stories/story-e40-s03-refactor-sandbox-pure-environment/README.md) | Sprint 21 | Week 41 Day 3-5 | Done        |
| E40-S04  | [Agent Process Lifecycle Management](./stories/story-e40-s04-agent-process-lifecycle-management/README.md)            | Sprint 21 | Week 42 Day 1-3 | Not Started |
| E40-S05  | [Integration Testing](./stories/story-e40-s05-integration-testing/README.md)                                          | Sprint 21 | Week 42 Day 3-5 | Not Started |

## Progress Snapshot

- [x] E40-S01 Design Stateless Daemon Gateway Architecture
- [x] E40-S02 Implement Daemon Gateway Service
- [x] E40-S03 Refactor Sandbox to Pure Execution Environment
- [ ] E40-S04 Agent Process Lifecycle Management
- [ ] E40-S05 Integration Testing

## Story Folder

- [Story Index](./stories/README.md)
