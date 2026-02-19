# SPR-24 Execution Plan

## Parallel Tracks

**Track K (E46 completion):** Frontend state normalization
**Track L (E43):** Flow editor deferral + cleanup
**Integration verification:** Cross-cutting validation (Week 48 Day 3-5)

Tracks K and L run in parallel. Integration verification follows.

---

## Week 47 Day 1-2

### Track K

- [ ] [E46-S04 - Task State Consolidation](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s04-task-state-consolidation/tasks.md)
  - Single useProjectTasks/useSprintTasks hooks
  - live-task-stream writes to React Query cache

### Track L

- [ ] [E43-S01 - Audit & Removal Plan](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s01-audit-removal-plan/tasks.md)
  - File inventory, dependency audit, data migration plan

## Week 47 Day 2-3

### Track K

- [ ] [E46-S05 - Optimistic Update Patterns](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s05-optimistic-update-patterns/tasks.md)
  - Instant UI for task status changes, message sends, thread actions
  - Rollback on server error

## Week 47 Day 3-4

### Track K

- [ ] [E46-S06 - Suspense & Error Boundaries](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s06-suspense-error-boundaries/tasks.md)
  - DataBoundary component, loading skeletons, error fallbacks

### Track L

- [ ] [E43-S02 - Thread Workflow Generation](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s02-thread-workflow-generation/tasks.md)
  - Agent generates scripts/GitHub Actions when asked
  - Workflow artifact storage

## Week 47 Day 4-5

### Track K

- [ ] [E46-S07 - Real-time Cache Invalidation](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s07-realtime-cache-invalidation/tasks.md)
  - WebSocket events → targeted setQueryData/invalidateQueries
  - Zero polling verification

## Week 48 Day 1-2

### Track L

- [ ] [E43-S03 - Remove Flow Editor](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s03-remove-flow-editor/tasks.md)
  - Delete ~17 flow-related files
  - Remove @xyflow/react dependency
  - Drop flow DB tables

## Week 48 Day 2-3

### Track L

- [ ] [E43-S04 - Update Navigation](../../epics/epic-43-flow-editor-deferral/stories/story-e43-s04-update-navigation/tasks.md)
  - Remove "Flows" from sidebar
  - Remove flow pages from app router
  - Set up redirects for bookmarked URLs

## Week 48 Day 3-5 — Integration Verification

All tracks merge. Full cross-cutting verification:

- [ ] **Execution path:** Send message → conversation API → execution context created → event bus triggers execution engine → daemon gateway dispatches → agent protocol adapter (Claude) → protocol events → API → WebSocket → frontend
- [ ] **3-process startup:** API server, execution engine, worker all start independently
- [ ] **Auth verification:** Web JWT, CLI JWT, daemon JWT all verify through single middleware
- [ ] **Observability:** Full trace visible in Jaeger/Tempo from message to response
- [ ] **Frontend state:** No useState duplication, no refetchInterval, all state from React Query or zustand
- [ ] **Zero polling:** `grep -r "setInterval\|refetchInterval\|setTimeout.*poll" apps/ packages/` returns zero matches
- [ ] **Flow editor gone:** No flow-related imports, routes, or components remain
- [ ] **Test suite:** `pnpm test` passes, `pnpm build` clean, `pnpm typecheck` clean

## Sprint Cadence

- Daily standup: coordinate flow editor removal with frontend state changes (both touch apps/web).
- Mid-sprint review (Week 47 Day 5): verify frontend state simplification working before flow editor removal.
- Sprint demo and phase retrospective: demonstrate full re-architected system end-to-end.
