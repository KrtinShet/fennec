# Sprint 20 - Foundation

## Status: Planned

## Scope

- Sprint ID: SPR-20
- Duration: Weeks 39-40
- Goal: Establish the foundational data model separation (conversation vs execution context) and design the event-driven architecture that replaces all polling.

## Committed Stories

| Story ID | Story                                                                                                                                         | Epic | Planned Window  |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E38-S01  | [Design Data Model](../../epics/epic-38-thread-execution-separation/stories/story-e38-s01-design-data-model/tasks.md)                         | E38  | Week 39 Day 1-2 |
| E38-S02  | [Execution Context Service](../../epics/epic-38-thread-execution-separation/stories/story-e38-s02-execution-context-service/tasks.md)         | E38  | Week 39 Day 3-5 |
| E38-S03  | [Conversation Service Refactor](../../epics/epic-38-thread-execution-separation/stories/story-e38-s03-conversation-service-refactor/tasks.md) | E38  | Week 40 Day 1-3 |
| E38-S04  | [Frontend Update](../../epics/epic-38-thread-execution-separation/stories/story-e38-s04-frontend-update/tasks.md)                             | E38  | Week 40 Day 3-5 |
| E38-S05  | [Data Migration](../../epics/epic-38-thread-execution-separation/stories/story-e38-s05-data-migration/tasks.md)                               | E38  | Week 40 Day 4-5 |
| E39-S01  | [Design Event Bus](../../epics/epic-39-event-driven-architecture/stories/story-e39-s01-design-event-bus/tasks.md)                             | E39  | Week 39 Day 1-2 |
| E39-S02  | [PgNotify Service](../../epics/epic-39-event-driven-architecture/stories/story-e39-s02-pgnotify-service/tasks.md)                             | E39  | Week 39 Day 3-5 |

## Exit Criteria

- [ ] Conversation and execution_context tables exist in DB schema
- [ ] Execution context service handles create/resume/parallel operations
- [ ] Thread service refactored to conversation service with no execution concerns
- [ ] Frontend updated to use conversation + execution context APIs
- [ ] Data migration script tested and ready for production
- [ ] Event bus architecture documented and approved
- [ ] PgNotify service operational with at least 2 channels (turn_created, task_status_changed)

## Detailed Plan

- [Execution Plan](./execution-plan.md)
