# E46-S01 Task Breakdown

## T1. Inventory useState/useReducer across components

- [x] Search all `.tsx` files in `apps/web/src/components/` for `useState` and `useReducer` calls
- [x] For each instance, determine if the state duplicates data from a TanStack Query hook in `apps/web/src/api/`
- [x] Document each finding: file, state variable, corresponding query key, recommendation (keep/migrate/eliminate)

## T2. Audit context providers

- [x] Read all 6 context providers in `apps/web/src/contexts/` (workspace, project, sidebar, notification, websocket, query)
- [x] Map which providers hold server-state duplicates vs. purely client state
- [x] Identify cross-provider dependencies (e.g., workspace context consuming project context data)
- [x] Document overlap between context state and existing React Query hooks

## T3. Audit streaming hooks

- [x] Review `use-thread-stream.ts` — document what state it maintains and whether it duplicates `useGetMessages` query data
- [x] Review `use-live-task-stream.ts` — document overlap with `useGetTasks` query data
- [x] Review `use-realtime-events.ts` — document what events it consumes and how they could drive cache invalidation instead
- [x] Produce recommendation for each: merge into query cache, keep as ephemeral stream state, or eliminate

## T4. Produce migration inventory document

- [x] Create `docs/project-management/phase-12-re-architecture/epics/epic-46-frontend-state-simplification/STATE-AUDIT.md`
- [x] Organize by category: duplicated server state, context overlap, streaming duplication
- [x] Include priority ranking for migration (most-duplicated first)

---

Total Estimate: 4 hours (1 day)
