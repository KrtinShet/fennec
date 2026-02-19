# SPR-20 Execution Plan

## Parallel Tracks

**Track A (E38 - Thread/Execution Separation):** packages/db, packages/types, apps/api
**Track B (E39 - Event Bus Foundations):** new packages/events, apps/api

Tracks A and B run in parallel. Track A focuses on data model; Track B focuses on infrastructure.

---

## Week 39 Day 1-2

### Track A

- [ ] [E38-S01 - Design Data Model](../../epics/epic-38-thread-execution-separation/stories/story-e38-s01-design-data-model/tasks.md)
  - Design conversation, execution_context, conversation_execution tables
  - Define types in @fennec/types
  - Write migration plan from thread table

### Track B

- [ ] [E39-S01 - Design Event Bus](../../epics/epic-39-event-driven-architecture/stories/story-e39-s01-design-event-bus/tasks.md)
  - Design pg LISTEN/NOTIFY channel schema
  - Define event catalog (turn_created, task_status_changed, execution_complete, sandbox_event)
  - Document failure handling and reconnection strategy

## Week 39 Day 3-5

### Track A

- [ ] [E38-S02 - Execution Context Service](../../epics/epic-38-thread-execution-separation/stories/story-e38-s02-execution-context-service/tasks.md)
  - Implement CRUD for execution contexts
  - Wire sandbox binding to execution context (not thread)
  - Update queue to dispatch by execution context

### Track B

- [ ] [E39-S02 - PgNotify Service](../../epics/epic-39-event-driven-architecture/stories/story-e39-s02-pgnotify-service/tasks.md)
  - Implement PgNotify wrapper with connection pool management
  - Set up channels: turn_created, task_status_changed
  - Implement listener lifecycle and error recovery

## Week 40 Day 1-3

### Track A

- [ ] [E38-S03 - Conversation Service Refactor](../../epics/epic-38-thread-execution-separation/stories/story-e38-s03-conversation-service-refactor/tasks.md)
  - Rename thread service to conversation service
  - Strip execution concerns (sandbox, queue, daemon) out of conversation layer
  - Update WebSocket channels from thread → conversation
  - Update all route handlers

## Week 40 Day 3-5

### Track A (continued)

- [ ] [E38-S04 - Frontend Update](../../epics/epic-38-thread-execution-separation/stories/story-e38-s04-frontend-update/tasks.md)
  - New API hooks: useConversation, useExecutionContext
  - Update chat components to use conversation API
  - Add execution context viewer for parallel agent status

- [ ] [E38-S05 - Data Migration](../../epics/epic-38-thread-execution-separation/stories/story-e38-s05-data-migration/tasks.md)
  - Write migration script: thread → conversation + execution_context
  - Validate data integrity
  - Test rollback capability

## Sprint Cadence

- Daily standup: track blockers between Track A and Track B.
- Mid-sprint review (Week 39 Day 5): verify data model and event bus designs are compatible.
- Sprint demo and retrospective: demonstrate conversation/execution separation + PgNotify working.
