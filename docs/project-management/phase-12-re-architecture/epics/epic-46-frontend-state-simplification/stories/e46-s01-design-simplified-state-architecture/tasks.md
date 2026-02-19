# E46-S01 Tasks

## T1: Audit current state inventory

- [ ] List every `useState` call in `apps/web/src/contexts/` and `apps/web/src/hooks/` — note what data it holds
- [ ] Identify all `localStorage.getItem/setItem` calls — note keys: `fennec-workspace-id`, `fennec-project-id-{workspaceId}`, `fennec-sidebar-collapsed`
- [ ] List all 26 React Query hooks in `apps/web/src/api/` — note their query keys
- [ ] Document which state is server-derived vs UI-only vs navigation
- [ ] Map out all component trees that consume each context provider
- [ ] Grep for `useWorkspace`, `useProject`, `useSidebar` to count consumer components

## T2: Design Zustand session store schema

- [ ] Define `SessionState` TypeScript interface:
  - `currentWorkspaceId: string | null`
  - `currentProjectId: string | null`
  - `activeThreadId: string | null`
  - `sidebarCollapsed: boolean`
  - `userPreferences: { theme: 'dark' | 'light', density: 'compact' | 'comfortable' }`
- [ ] Define store actions: `setWorkspace()`, `setProject()`, `setActiveThread()`, `toggleSidebar()`, `setUserPreferences()`
- [ ] Define selector hooks: `useCurrentWorkspaceId()`, `useCurrentProjectId()`, `useActiveThreadId()`, `useSidebarCollapsed()`
- [ ] Choose Zustand middleware: `immer` for nested updates, `devtools` for dev mode
- [ ] Define store file location: `apps/web/src/store/session.ts`

## T3: Design WebSocket → React Query cache integration

- [ ] Map each WebSocket event type to a React Query cache operation:
  - `agent_output` → `queryClient.setQueryData(["messages", threadId], updater)`
  - `status_change` → `queryClient.setQueryData(["thread", threadId], updater)`
  - `turn_complete` → `queryClient.invalidateQueries(["messages", threadId])`
  - `task_updated` → `queryClient.setQueryData(["tasks", workspaceId], updater)`
- [ ] Define the streaming message cache shape: messages list with ephemeral `isStreaming` flag
- [ ] Design the `useWebSocketCacheSync` hook that wires events to cache operations
- [ ] Determine ordering guarantee: events must append in timestamp order
- [ ] Define cleanup: streaming flag cleared on `turn_complete`, no stale `isStreaming` messages

## T4: Write migration mapping document

- [ ] Create `docs/project-management/phase-12-re-architecture/epics/epic-46-frontend-state-simplification/MIGRATION-MAP.md`
- [ ] Table: old state source → new location → migration story
  - `workspace-context.tsx` state → session store + React Query → E46-S02, E46-S04
  - `project-context.tsx` state → session store + React Query → E46-S02, E46-S04
  - `sidebar-context.tsx` state → session store → E46-S02, E46-S04
  - `use-thread-stream.ts` streaming state → React Query cache → E46-S03
  - `localStorage` persistence → user preferences API → E46-S05
- [ ] Define migration order (which story removes which context)
- [ ] List all components that need updating per context removal
- [ ] Identify any circular dependencies that must be resolved first

## T5: Review and finalize architecture document

- [ ] Write `ARCHITECTURE.md` in this story directory summarizing:
  - Before/after state model diagram
  - Store schema
  - WebSocket cache integration design
  - Migration order
- [ ] Verify no server data lives in Zustand (only IDs and UI state)
- [ ] Verify React Query is the sole source of truth for all server data
- [ ] Review for potential hydration issues (SSR/SSG if applicable)
- [ ] Get architecture sign-off before E46-S02 begins
