# E38-S04 Task Breakdown

## T1. Update `apps/web/src/types/chat.ts`

- [x] Read current `apps/web/src/types/chat.ts` — identify all fields on `ExtendedThread` that map to conversation vs. execution context
- [x] Add `Conversation` interface: `{ id, workspaceId, projectId, title, type, status, messageCount, lastMessagePreview, agentType, agentModel, createdAt, updatedAt }`
- [x] Add `ConversationMessage` interface: `{ id, conversationId, role, content, metadata, source, createdAt }`
- [x] Add `ExecutionContext` interface: `{ id, workspaceId, status, sandboxId, sandboxProvider, sandboxStatus, sessionId, headless, createdAt }` (excludes daemonToken for client security)
- [x] Keep `ExtendedThread` as a type alias for backward compat: `type ExtendedThread = Conversation` with `@deprecated` JSDoc
- [x] Export all new types from `apps/web/src/types/index.ts`

## T2. Create `apps/web/src/api/conversation.ts`

- [x] `useGetConversations(projectId, workspaceId)` — fetches `GET /api/projects/:projectId/conversations` using `apiClient`, returns `{ conversations, conversationsLoading, conversationsError, conversationsEmpty }`
- [x] `useGetConversation(conversationId, projectId)` — fetches `GET /api/projects/:projectId/conversations/:id`, returns `{ conversation, conversationLoading, conversationError, conversationValidating }`
- [x] `useGetConversationMessages(conversationId)` — fetches `GET /api/conversations/:id/messages`, returns `{ messages, messagesLoading, messagesError }`
- [x] `useCreateConversation()` — mutation to `POST /api/projects/:projectId/conversations`, invalidates `["conversations", projectId]` on success
- [x] `useUpdateConversation()` — mutation to `PATCH /api/projects/:projectId/conversations/:id`
- [x] `useDeleteConversation()` — mutation to `DELETE /api/projects/:projectId/conversations/:id`
- [x] `useDispatchConversationTurn()` — mutation to `POST /api/projects/:projectId/conversations/:id/dispatch` (mirrors current thread dispatch)
- [x] Follow exact hook pattern from `apps/web/src/api/thread.ts` — all hooks use `useMemo` for return values

## T3. Create `apps/web/src/api/execution-context.ts`

- [x] `useGetExecutionContexts(conversationId)` — fetches `GET /api/conversations/:id/execution-contexts`, returns `{ executionContexts, executionContextsLoading, executionContextsEmpty }`
- [x] `useGetExecutionContext(contextId)` — fetches `GET /api/execution-contexts/:id`
- [x] `useCreateExecutionContext(conversationId)` — mutation to `POST /api/conversations/:id/execution-contexts`
- [x] Use `queryKey: ["execution-contexts", conversationId]` pattern

## T4. Update chat components to use Conversation API

- [x] Read `apps/web/src/components/thread/` directory — identify all components that import from `apps/web/src/api/thread.ts`
- [ ] Update each component to import from `apps/web/src/api/conversation.ts` instead — DEFERRED: existing thread hooks still work via ExtendedThread alias; actual switchover happens during gradual migration
- [ ] Replace `useGetThreads` → `useGetConversations`, `useGetThread` → `useGetConversation`, etc. — DEFERRED
- [ ] Update prop types from `ExtendedThread` to `Conversation` where used as explicit prop types — DEFERRED
- [x] Keep existing component names and file paths — only change the hook imports and type imports
- [x] Fixed nullability issues in command-bar.tsx, thread-list.tsx, chat/[threadId]/page.tsx for Conversation type compat

## T5. Create `apps/web/src/components/conversation/ExecutionContextPanel.tsx`

- [x] Panel component that receives `conversationId` prop
- [x] Uses `useGetExecutionContexts(conversationId)` to fetch all linked execution contexts
- [x] Shows each context as a status card: sandbox status badge (provisioning/running/hibernated), agent type icon, start time
- [x] Shows "Add parallel agent" button that calls `useCreateExecutionContext` mutation
- [ ] Connects to `execution-context:${contextId}` WebSocket channel to receive live sandbox status updates — DEFERRED (T6/T7)
- [x] Uses existing Tailwind dark-mode styles and Fennec Orange (`#FF6B2B`) accent for active status indicators

## T6. Update WebSocket subscription in `apps/web/src/hooks/use-realtime-events.ts`

- [ ] Read current `apps/web/src/hooks/use-realtime-events.ts` — find channel subscription pattern — DEFERRED per instructions
- [ ] Change channel from `thread:${threadId}` to `conversation:${conversationId}` — DEFERRED
- [ ] Add separate channel subscription for `execution-context:${contextId}` to receive sandbox status events — DEFERRED
- [ ] Ensure React Query invalidation on WebSocket message uses `["conversation", conversationId]` query key instead of `["thread", threadId]` — DEFERRED

## T7. Update streaming hook

- [ ] Read `apps/web/src/hooks/use-live-task-stream.ts` — check if it uses `threadId` for WebSocket channel — DEFERRED per instructions
- [ ] Update channel parameter from `threadId` to `conversationId` — DEFERRED
- [ ] Update any component passing `threadId` to this hook to pass `conversationId` instead — DEFERRED

---

Total Estimate: 2 days
