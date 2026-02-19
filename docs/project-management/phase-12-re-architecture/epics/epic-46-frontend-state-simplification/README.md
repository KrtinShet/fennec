# E46 - Frontend State Simplification

**Status**: Not Started
**Priority**: MEDIUM
**Sprints**: SPR-23, SPR-24
**Phase**: 12 (Re-Architecture)

## Description

Consolidate the frontend's fragmented state architecture — 6 context providers, parallel streaming state that duplicates React Query cache, and localStorage persistence — into a clean, predictable model: a single Zustand session store for UI/navigation state, React Query exclusively for server state, and WebSocket events that write directly to the React Query cache.

## Problem Statement

The current frontend state model has accumulated too many seams:

- **6 context providers**: `workspace-context.tsx`, `project-context.tsx`, `sidebar-context.tsx`, `websocket-context.tsx`, `notification-context.tsx`, `query-provider.tsx`
- **Streaming state duplication**: `use-thread-stream.ts` maintains `streamingMessages` and `threadStatus` in local `useState`, which mirrors data that already lives (or should live) in React Query cache
- **localStorage everywhere**: workspace selection (`fennec-workspace-id`), project selection (`fennec-project-id-{workspaceId}`), and sidebar state (`fennec-sidebar-collapsed`) all persisted to localStorage, creating device-local state that diverges across tabs and sessions
- **Context prop drilling**: any component needing workspace + project + sidebar state must be nested under 3 providers and call 3 different hooks
- **No single source of truth**: active workspace can be `workspaces[0]`, `localStorage`, or `currentWorkspace` from context — historically a source of bugs

## Goals

1. Introduce a single Zustand session store for workspace, project, active thread, and sidebar state
2. Move all server state exclusively to React Query — no parallel `useState` for data that comes from the API
3. Eliminate streaming state duplication — WebSocket `agent_output` events append directly to React Query cache
4. Replace localStorage persistence with server-synced user preferences API
5. Reduce context providers from 6 to 3 (query, websocket, notification)

## Target Architecture

```
Session Store (zustand)
  ├── currentWorkspaceId     — active workspace selection
  ├── currentProjectId       — active project selection
  ├── activeThreadId         — thread being viewed
  ├── sidebarCollapsed       — sidebar UI state
  └── userPreferences        — theme, density, notifications

React Query Cache (server state)
  ├── workspaces[]           — fetched from /api/workspaces
  ├── projects[]             — fetched from /api/projects
  ├── threads[]              — fetched from /api/threads
  ├── messages[threadId]     — fetched from /api/threads/:id/messages
  └── tasks[]                — fetched from /api/tasks

WebSocket (event bus → cache writes)
  ├── agent_output    → queryClient.setQueryData(["messages", threadId], ...)
  ├── status_change   → queryClient.setQueryData(["thread", threadId], ...)
  └── turn_complete   → queryClient.invalidateQueries(["messages", threadId])

Context Providers (3, down from 6)
  ├── QueryProvider           — TanStack Query client
  ├── WebSocketProvider       — connection factory
  └── NotificationProvider   — toast/alert state (purely local UI)
```

## Dependencies

- E39 (Event-Driven Architecture) — WebSocket event schema must be stable before implementing cache-direct writes
- E44 (Unified Auth) — User preferences API must exist before migrating localStorage to server sync

## Stories

| Story                                                                        | Title                                 | Sprints               | Status      |
| ---------------------------------------------------------------------------- | ------------------------------------- | --------------------- | ----------- |
| [E46-S01](./stories/story-e46-s01-state-audit/README.md)                     | State Audit                           | SPR-23 D1-2           | Done        |
| [E46-S02](./stories/story-e46-s02-query-key-normalization/README.md)         | Query Key Normalization               | SPR-23 D3-5           | Done        |
| [E46-S03](./stories/e46-s03-eliminate-streaming-state-duplication/README.md) | Eliminate Streaming State Duplication | SPR-23 D5 – SPR-24 D1 | Not Started |
| [E46-S04](./stories/e46-s04-consolidate-context-providers/README.md)         | Consolidate Context Providers         | SPR-24 D2-3           | Not Started |
| [E46-S04b](./stories/story-e46-s04-task-state-consolidation/README.md)       | Task State Consolidation              | SPR-24 D1-2           | Done        |
| [E46-S05](./stories/e46-s05-remove-localstorage-persistence/README.md)       | Remove localStorage Persistence       | SPR-24 D4-5           | Not Started |
| [E46-S05b](./stories/story-e46-s05-optimistic-update-patterns/README.md)     | Optimistic Update Patterns            | SPR-24                | Done        |
| [E46-S06](./stories/story-e46-s06-suspense-error-boundaries/README.md)       | Suspense & Error Boundaries           | SPR-24                | Done        |
| [E46-S07](./stories/story-e46-s07-realtime-cache-invalidation/README.md)     | Realtime Cache Invalidation           | SPR-24                | Done        |

## Acceptance Criteria

- [ ] Session store (Zustand) holds workspace, project, active thread, sidebar state
- [ ] React Query cache is the exclusive source of all server data — no parallel local state
- [ ] WebSocket events write directly to React Query cache (`queryClient.setQueryData`)
- [ ] No `useState` in `use-thread-stream.ts` for data that belongs in cache
- [ ] Context providers reduced from 6 to 3
- [ ] No `localStorage` calls in `workspace-context.tsx`, `project-context.tsx`, `sidebar-context.tsx`
- [ ] User preferences (workspace selection, sidebar collapsed) survive page refresh via server sync
- [ ] All existing real-time features (streaming, notifications, events) still function
- [ ] `pnpm typecheck` passes cleanly
- [ ] `pnpm test` passes — all frontend unit tests green

## Technical Scope

### Files to Remove

- `apps/web/src/contexts/workspace-context.tsx` (state migrated to session store)
- `apps/web/src/contexts/project-context.tsx` (state migrated to session store)
- `apps/web/src/contexts/sidebar-context.tsx` (state migrated to session store)

### Files to Create

- `apps/web/src/store/session.ts` — Zustand session store
- `apps/web/src/store/index.ts` — store exports
- `apps/api/src/routes/user-preferences.ts` — user preferences API
- `apps/api/src/services/user-preferences.ts` — preferences service
- `packages/db/src/schema/user-preferences.ts` — preferences schema

### Files to Modify

- `apps/web/src/hooks/use-thread-stream.ts` — remove `useState`, write to cache
- `apps/web/src/contexts/websocket-context.tsx` — retain but simplify
- All consumer components that call `useWorkspace()`, `useProject()`, `useSidebar()`

## Notes

- Migration should be incremental — replace one context at a time to minimize blast radius
- Zustand `immer` middleware recommended for nested state updates
- React Query `setQueryData` for streaming must preserve message ordering
- Server sync should debounce on user preference changes (500ms)

## Story Folder

- [Story Index](./stories/README.md)
