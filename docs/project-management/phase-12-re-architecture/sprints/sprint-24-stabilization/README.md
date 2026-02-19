# Sprint 24 - Stabilization

## Status: Planned

## Scope

- Sprint ID: SPR-24
- Duration: Weeks 47-48
- Goal: Complete frontend state simplification, formally defer the flow editor with documented rationale, and perform cross-cutting integration verification across all Phase 12 changes.

## Committed Stories

| Story ID | Story                                                                                                                                        | Epic | Planned Window  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E46-S04  | [Task State Consolidation](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s04-task-state-consolidation/tasks.md)        | E46  | Week 47 Day 1-2 |
| E46-S05  | [Optimistic Update Patterns](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s05-optimistic-update-patterns/tasks.md)    | E46  | Week 47 Day 2-3 |
| E46-S06  | [Suspense & Error Boundaries](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s06-suspense-error-boundaries/tasks.md)    | E46  | Week 47 Day 3-4 |
| E46-S07  | [Real-time Cache Invalidation](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s07-realtime-cache-invalidation/tasks.md) | E46  | Week 47 Day 4-5 |
| E43-S01  | [Audit & Removal Plan](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s01-audit-removal-plan/tasks.md)                           | E43  | Week 47 Day 1-2 |
| E43-S02  | [Thread Workflow Generation](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s02-thread-workflow-generation/tasks.md)             | E43  | Week 47 Day 3-4 |
| E43-S03  | [Remove Flow Editor](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s03-remove-flow-editor/tasks.md)                             | E43  | Week 48 Day 1-2 |
| E43-S04  | [Update Navigation](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s04-update-navigation/tasks.md)                               | E43  | Week 48 Day 2-3 |

## Integration Verification (Week 48 Day 3-5)

Cross-cutting verification across all Phase 12 changes:

- [ ] End-to-end execution: conversation → execution context → event bus → daemon gateway → agent protocol → response
- [ ] All 3 processes start independently and communicate via pg NOTIFY
- [ ] JWT auth works across web, CLI, and daemon
- [ ] OpenTelemetry traces span the full pipeline
- [ ] Frontend state has zero duplication (no parallel streaming state)
- [ ] No polling patterns remain (grep verification)
- [ ] Flow editor fully removed, no dead references
- [ ] All existing tests still pass (pnpm test)
- [ ] Build clean (pnpm build && pnpm typecheck)

## Exit Criteria

- [ ] Frontend state fully simplified (zustand session store + React Query only)
- [ ] Optimistic updates work for task status, message sends, thread actions
- [ ] Suspense boundaries provide loading states throughout the app
- [ ] WebSocket events drive all real-time cache updates
- [ ] Flow editor fully removed (~17 files deleted)
- [ ] Thread-driven workflow generation operational
- [ ] Navigation updated with no dead links
- [ ] Full integration verification passes (all checkboxes above)
- [ ] Phase 12 success criteria met (all 10 items from phase README)

## Detailed Plan

- [Execution Plan](./execution-plan.md)
