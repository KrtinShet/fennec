# E38 - Thread & Execution Context Separation

Decouple the overloaded `thread` entity into two first-class entities: **Conversation** (the UI-layer chat session) and **ExecutionContext** (the infrastructure-layer sandbox + daemon session). This eliminates the 8-way coupling on `threadId` across turn processor, queue, sandbox manager, WebSocket, and daemon event services, and enables parallel agents per conversation and headless executions with no UI counterpart.

## Priority

HIGH — Architectural prerequisite for multi-agent parallelism and headless pipeline execution. Unblocks E39 (event-driven) and E44 (unified auth).

## Dependencies

- Phase 12 sprint planning must be complete (SPR-20 defined)
- No upstream epic dependencies within Phase 12

## Sprint Coverage

- Sprint 20

## Stories

| Story ID | Story                                                                                                              | Sprint    | Planned Window  | Status      |
| -------- | ------------------------------------------------------------------------------------------------------------------ | --------- | --------------- | ----------- |
| E38-S01  | [Design Conversation & Execution Context Data Model](./stories/story-e38-s01-design-data-model/README.md)          | Sprint 20 | Week 40 Day 1-2 | Not Started |
| E38-S02  | [Implement Execution Context Service](./stories/story-e38-s02-execution-context-service/README.md)                 | Sprint 20 | Week 40 Day 2-3 | Not Started |
| E38-S03  | [Refactor Thread Service to Conversation Service](./stories/story-e38-s03-conversation-service-refactor/README.md) | Sprint 20 | Week 40 Day 3-4 | Not Started |
| E38-S04  | [Update Frontend for Conversation + Execution Context](./stories/story-e38-s04-frontend-update/README.md)          | Sprint 20 | Week 40 Day 4-5 | Not Started |
| E38-S05  | [Data Migration Script](./stories/story-e38-s05-data-migration/README.md)                                          | Sprint 20 | Week 41 Day 1-2 | Not Started |

## Progress Snapshot

- [ ] E38-S01 Design Conversation & Execution Context Data Model
- [ ] E38-S02 Implement Execution Context Service
- [ ] E38-S03 Refactor Thread Service to Conversation Service
- [ ] E38-S04 Update Frontend for Conversation + Execution Context
- [ ] E38-S05 Data Migration Script

## Story Folder

- [Story Index](./stories/README.md)
