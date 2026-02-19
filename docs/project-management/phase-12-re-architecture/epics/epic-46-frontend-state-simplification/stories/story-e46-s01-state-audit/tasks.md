# E46-S01 Task Breakdown

## T1. Inventory useState/useReducer across components

- [ ] Search all `.tsx` files in `apps/web/src/components/` for `useState` and `useReducer` calls
- [ ] For each instance, determine if the state duplicates data from a TanStack Query hook in `apps/web/src/api/`
- [ ] Document each finding: file, state variable, corresponding query key, recommendation (keep/migrate/eliminate)

## T2. Audit context providers

- [ ] Read all 6 context providers in `apps/web/src/contexts/` (workspace, project, sidebar, notification, websocket, query)
- [ ] Map which providers hold server-state duplicates vs. purely client state
- [ ] Identify cross-provider dependencies (e.g., workspace context consuming project context data)
- [ ] Document overlap between context state and existing React Query hooks

## T3. Audit streaming hooks

- [ ] Review `use-thread-stream.ts` — document what state it maintains and whether it duplicates `useGetMessages` query data
- [ ] Review `use-live-task-stream.ts` — document overlap with `useGetTasks` query data
- [ ] Review `use-realtime-events.ts` — document what events it consumes and how they could drive cache invalidation instead
- [ ] Produce recommendation for each: merge into query cache, keep as ephemeral stream state, or eliminate

## T4. Produce migration inventory document

- [ ] Create `docs/project-management/phase-12-re-architecture/epics/epic-46-frontend-state-simplification/STATE-AUDIT.md`
- [ ] Organize by category: duplicated server state, context overlap, streaming duplication
- [ ] Include priority ranking for migration (most-duplicated first)

---

Total Estimate: 4 hours (1 day)
