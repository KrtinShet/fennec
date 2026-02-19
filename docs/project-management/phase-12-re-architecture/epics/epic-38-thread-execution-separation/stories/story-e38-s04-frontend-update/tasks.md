# E38-S04 Task Breakdown

## T1. Update `apps/web/src/types/chat.ts`

- [ ] Read current `apps/web/src/types/chat.ts` — identify all fields on `ExtendedThread` that map to conversation vs. execution context
- [ ] Add `Conversation` interface: `{ id, workspaceId, projectId, title, type, status, messageCount, lastMessagePreview, agentType, agentModel, createdAt, updatedAt }`
- [ ] Add `ConversationMessage` interface: `{ id, conversationId, role, content, metadata, source, createdAt }`
- [ ] Add `ExecutionContext` interface: `{ id, workspaceId, status, sandboxId, sandboxProvider, sandboxStatus, sessionId, headless, createdAt }` (excludes daemonToken for client security)
- [ ] Keep `ExtendedThread` as a type alias for backward compat: `type ExtendedThread = Conversation` with `@deprecated` JSDoc
- [ ] Export all new types from `apps/web/src/types/index.ts`

## T2. Create `apps/web/src/api/conversation.ts`

- [ ] `useGetConversations(projectId, workspaceId)` — fetches `GET /api/projects/:projectId/conversations` using `apiClient`, returns `{ conversations, conversationsLoading, conversationsError, conversationsEmpty }`
- [ ] `useGetConversation(conversationId, projectId)` — fetches `GET /api/projects/:projectId/conversations/:id`, returns `{ conversation, conversationLoading, conversationError, conversationValidating }`
- [ ] `useGetConversationMessages(conversationId)` — fetches `GET /api/conversations/:id/messages`, returns `{ messages, messagesLoading, messagesError }`
- [ ] `useCreateConversation()` — mutation to `POST /api/projects/:projectId/conversations`, invalidates `["conversations", projectId]` on success
- [ ] `useUpdateConversation()` — mutation to `PATCH /api/projects/:projectId/conversations/:id`
- [ ] `useDeleteConversation()` — mutation to `DELETE /api/projects/:projectId/conversations/:id`
- [ ] `useDispatchConversationTurn()` — mutation to `POST /api/projects/:projectId/conversations/:id/dispatch` (mirrors current thread dispatch)
- [ ] Follow exact hook pattern from `apps/web/src/api/thread.ts` — all hooks use `useMemo` for return values

## T3. Create `apps/web/src/api/execution-context.ts`

- [ ] `useGetExecutionContexts(conversationId)` — fetches `GET /api/conversations/:id/execution-contexts`, returns `{ executionContexts, executionContextsLoading, executionContextsEmpty }`
- [ ] `useGetExecutionContext(contextId)` — fetches `GET /api/execution-contexts/:id`
- [ ] `useCreateExecutionContext(conversationId)` — mutation to `POST /api/conversations/:id/execution-contexts`
- [ ] Use `queryKey: ["execution-contexts", conversationId]` pattern

## T4. Update chat components to use Conversation API

- [ ] Read `apps/web/src/components/thread/` directory — identify all components that import from `apps/web/src/api/thread.ts`
- [ ] Update each component to import from `apps/web/src/api/conversation.ts` instead
- [ ] Replace `useGetThreads` → `useGetConversations`, `useGetThread` → `useGetConversation`, etc.
- [ ] Update prop types from `ExtendedThread` to `Conversation` where used as explicit prop types
- [ ] Keep existing component names and file paths — only change the hook imports and type imports

## T5. Create `apps/web/src/components/conversation/ExecutionContextPanel.tsx`

- [ ] Panel component that receives `conversationId` prop
- [ ] Uses `useGetExecutionContexts(conversationId)` to fetch all linked execution contexts
- [ ] Shows each context as a status card: sandbox status badge (provisioning/running/hibernated), agent type icon, start time
- [ ] Shows "Add parallel agent" button that calls `useCreateExecutionContext` mutation
- [ ] Connects to `execution-context:${contextId}` WebSocket channel to receive live sandbox status updates
- [ ] Uses existing Tailwind dark-mode styles and Fennec Orange (`#FF6B2B`) accent for active status indicators

## T6. Update WebSocket subscription in `apps/web/src/hooks/use-realtime-events.ts`

- [ ] Read current `apps/web/src/hooks/use-realtime-events.ts` — find channel subscription pattern
- [ ] Change channel from `thread:${threadId}` to `conversation:${conversationId}`
- [ ] Add separate channel subscription for `execution-context:${contextId}` to receive sandbox status events
- [ ] Ensure React Query invalidation on WebSocket message uses `["conversation", conversationId]` query key instead of `["thread", threadId]`

## T7. Update streaming hook

- [ ] Read `apps/web/src/hooks/use-live-task-stream.ts` — check if it uses `threadId` for WebSocket channel
- [ ] Update channel parameter from `threadId` to `conversationId`
- [ ] Update any component passing `threadId` to this hook to pass `conversationId` instead

---

Total Estimate: 2 days
