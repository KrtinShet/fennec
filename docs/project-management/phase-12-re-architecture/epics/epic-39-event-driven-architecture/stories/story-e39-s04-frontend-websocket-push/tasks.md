# E39-S04 Task Breakdown

## T1. Audit all `refetchInterval` usages in frontend hooks

- [ ] Search `apps/web/src/api/` for all `refetchInterval` — list every file and value: `grep -r "refetchInterval" apps/web/src/api/`
- [ ] Search `apps/web/src/api/` for `staleTime: 0` or `staleTime` overrides that indicate aggressive polling
- [ ] Record each: hook name, file, interval value, purpose (e.g., thread.ts: `refetchInterval: 2000` for polling thread status)
- [ ] Create `docs/project-management/phase-12-re-architecture/epics/epic-39-event-driven-architecture/frontend-polling-audit.md` with the full list

## T2. Design server-side invalidation push logic

- [ ] Read `apps/web/src/lib/websocket.ts` — understand current WebSocket message format
- [ ] Read any existing WebSocket broadcast logic in `apps/api/` — find where messages are pushed to connected clients
- [ ] Design `QueryInvalidationMessage` shape: `{ type: 'query_invalidation', queryKeys: string[][], timestamp: number }` — matches `QueryInvalidationEvent` from E39-S01 types
- [ ] Map each server event to query keys it should invalidate:
  - `turn_completed` → `["thread", conversationId]`, `["messages", conversationId]`
  - `task_status_changed` → `["tasks", projectId]`, `["task", taskId]`
  - `execution_complete` → `["execution-contexts", conversationId]`
  - `sandbox_status_changed` → `["execution-contexts", conversationId]`
  - `daemon_message` → `["messages", conversationId]`
- [ ] Document mapping in architecture doc

## T3. Implement server-side invalidation push

- [ ] In `apps/api/src/services/daemon-event.ts` (or the existing WebSocket broadcast location), after storing a message, build a `QueryInvalidationMessage` and send it via `broadcastToClient(sessionId, message)` using the existing WebSocket server
- [ ] Subscribe to all relevant events via `eventBus.subscribe()` and emit invalidation to connected client's WebSocket session: map `conversationId` → `sessionId` via active WebSocket connections registry
- [ ] Create `apps/api/src/lib/ws-invalidation.ts` with `broadcastInvalidation(conversationId: string, queryKeys: string[][]): void` — finds all WebSocket clients subscribed to `conversation:${conversationId}` channel and sends the invalidation message

## T4. Create `apps/web/src/lib/query-invalidation.ts`

- [ ] Export `handleQueryInvalidation(queryClient: QueryClient, message: QueryInvalidationMessage): void`
- [ ] For each `queryKey` in `message.queryKeys`, call `queryClient.invalidateQueries({ queryKey })`
- [ ] Add deduplication: if same query key received twice within 50ms (WebSocket race), only invalidate once (use a `Map<string, number>` debounce)
- [ ] Add `invalidateConversation(queryClient, conversationId)` helper that invalidates both `["thread", conversationId]` and `["messages", conversationId]` — for convenience in hook handlers

## T5. Update `apps/web/src/hooks/use-realtime-events.ts`

- [ ] Read current file — find the WebSocket message handler
- [ ] Add a branch for `message.type === 'query_invalidation'` that calls `handleQueryInvalidation(queryClient, message)`
- [ ] Import `useQueryClient` from `@tanstack/react-query` and pass to the handler
- [ ] Keep all existing message handlers intact — only ADD the new branch

## T6. Remove `refetchInterval` from all API hooks

- [ ] Remove `refetchInterval` from `apps/web/src/api/thread.ts` — queries for threads and messages should no longer poll
- [ ] Remove any `refetchInterval` from `apps/web/src/api/task.ts`
- [ ] Remove any `refetchInterval` from other hook files identified in T1
- [ ] Verify each hook still works by triggering the corresponding server event and confirming the UI updates within 1 second

## T7. Fallback: keep `staleTime` reasonable

- [ ] For queries that don't yet have server-push invalidation wired, set `staleTime: 30_000` instead of removing `refetchInterval` and leaving `staleTime: 0` — prevents aggressive re-fetching on focus
- [ ] Add a comment `// TODO E39: add push invalidation` to any hook still relying on staleTime for freshness

---

Total Estimate: 2.5 days
