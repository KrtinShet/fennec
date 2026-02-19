# E39-S04 Task Breakdown

## T1. Audit all `refetchInterval` usages in frontend hooks

- [x] Search `apps/web/src/api/` for all `refetchInterval` — list every file and value: `grep -r "refetchInterval" apps/web/src/api/`
- [x] Search `apps/web/src/api/` for `staleTime: 0` or `staleTime` overrides that indicate aggressive polling
- [x] Record each: hook name, file, interval value, purpose (e.g., thread.ts: `refetchInterval: 2000` for polling thread status)
- [x] Create `docs/project-management/phase-12-re-architecture/epics/epic-39-event-driven-architecture/frontend-polling-audit.md` with the full list

## T2. Design server-side invalidation push logic

- [x] Read `apps/web/src/lib/websocket.ts` — understand current WebSocket message format
- [x] Read any existing WebSocket broadcast logic in `apps/api/` — find where messages are pushed to connected clients
- [x] Design `QueryInvalidationMessage` shape: `{ type: 'query_invalidation', queryKeys: string[][], timestamp: number }` — matches `QueryInvalidationEvent` from E39-S01 types
- [x] Map each server event to query keys it should invalidate:
  - `turn_completed` → `["thread", conversationId]`, `["messages", conversationId]`
  - `task_status_changed` → `["tasks", projectId]`, `["task", taskId]`
  - `execution_complete` → `["execution-contexts", conversationId]`
  - `sandbox_status_changed` → `["execution-contexts", conversationId]`
  - `daemon_message` → `["messages", conversationId]`
- [x] Document mapping in architecture doc

## T3. Implement server-side invalidation push

- [x] In `apps/api/src/services/daemon-event.ts` (or the existing WebSocket broadcast location), after storing a message, build a `QueryInvalidationMessage` and send it via `broadcastToClient(sessionId, message)` using the existing WebSocket server
- [x] Subscribe to all relevant events via `eventBus.subscribe()` and emit invalidation to connected client's WebSocket session: map `conversationId` → `sessionId` via active WebSocket connections registry
- [x] Create `apps/api/src/lib/ws-invalidation.ts` with `broadcastInvalidation(conversationId: string, queryKeys: string[][]): void` — finds all WebSocket clients subscribed to `conversation:${conversationId}` channel and sends the invalidation message

## T4. Create `apps/web/src/lib/query-invalidation.ts`

- [x] Export `handleQueryInvalidation(queryClient: QueryClient, message: QueryInvalidationMessage): void`
- [x] For each `queryKey` in `message.queryKeys`, call `queryClient.invalidateQueries({ queryKey })`
- [x] Add deduplication: if same query key received twice within 50ms (WebSocket race), only invalidate once (use a `Map<string, number>` debounce)
- [x] Add `invalidateConversation(queryClient, conversationId)` helper that invalidates both `["thread", conversationId]` and `["messages", conversationId]` — for convenience in hook handlers

## T5. Update `apps/web/src/hooks/use-realtime-events.ts`

- [x] Read current file — find the WebSocket message handler
- [x] Add a branch for `message.type === 'query_invalidation'` that calls `handleQueryInvalidation(queryClient, message)`
- [x] Import `useQueryClient` from `@tanstack/react-query` and pass to the handler
- [x] Keep all existing message handlers intact — only ADD the new branch

Note: Instead of modifying `use-realtime-events.ts` (which is for UI-level event subscriptions), the query_invalidation handler was added to `websocket-context.tsx` where the shared user connection lives and queryClient is already available. This is architecturally cleaner — cache invalidation belongs at the infrastructure level, not in the UI event hook.

## T6. Remove `refetchInterval` from all API hooks

- [x] Remove `refetchInterval` from `apps/web/src/api/flow.ts` (was the only file using it: `refetchInterval: 3000` in `useGetFlowRunSteps`)
- [x] Remove any `refetchInterval` from `apps/web/src/api/task.ts` — none found
- [x] Remove any `refetchInterval` from other hook files identified in T1 — none found (only flow.ts had it)
- [ ] Verify each hook still works by triggering the corresponding server event and confirming the UI updates within 1 second

## T7. Fallback: keep `staleTime` reasonable

- [x] For queries that don't yet have server-push invalidation wired, set `staleTime: 30_000` instead of removing `refetchInterval` and leaving `staleTime: 0` — prevents aggressive re-fetching on focus
- [x] Add a comment `// TODO E39: add push invalidation` to any hook still relying on staleTime for freshness

---

Total Estimate: 2.5 days
