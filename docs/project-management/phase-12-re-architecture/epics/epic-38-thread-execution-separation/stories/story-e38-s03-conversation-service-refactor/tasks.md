# E38-S03 Task Breakdown

## T1. Create `apps/api/src/services/conversation.ts`

- [ ] Copy `apps/api/src/services/thread.ts` as starting point
- [ ] Change all `thread` table references to `conversation` table (from new schema in `packages/db/src/schema/conversation.ts`)
- [ ] Change all `threadMessage` references to `conversation_message` table
- [ ] Remove all sandbox/lock columns from every update call: drop `sandboxId`, `sandboxProvider`, `sandboxStatus`, `bootingSubstatus`, `sessionId`, `daemonToken`, `lockedBy`, `lockType`, `lockedAt`, `featureBranch`, `diffFilesChanged`, `diffInsertions`, `diffDeletions`
- [ ] Rename all functions: `getThreadsByProject` → `getConversationsByProject`, `getThreadById` → `getConversationById`, `createThread` → `createConversation`, `updateThread` → `updateConversation`, `deleteThread` → `deleteConversation`, `archiveThread` → `archiveConversation`, `createMessage` → `createConversationMessage`, `getMessagesByThread` → `getMessagesByConversation`
- [ ] Keep lock functions (`acquireLock`, `releaseLock`, `isThreadLocked`, `validateLockEligibility`) but update them to operate on `execution_context` table — import from `execution-context.ts` service instead

## T2. Create `apps/api/src/routes/conversation.ts`

- [ ] Copy `apps/api/src/routes/thread.ts` as starting point
- [ ] Replace all service imports: `import * as ThreadService from "../services/thread"` → `import * as ConversationService from "../services/conversation"`
- [ ] Keep URL paths identical for backward compatibility: `GET /api/projects/:projectId/threads` still works but delegates to `ConversationService.getConversationsByProject`
- [ ] Add new canonical paths: `GET /api/projects/:projectId/conversations`, etc.
- [ ] Thread dispatch endpoint (`POST /api/projects/:projectId/threads/:threadId/dispatch`) — update to create a turn linked to a `conversationId` and optionally resolve `executionContextId`
- [ ] Mount both old and new route paths in `apps/api/src/index.ts` (old paths forward to same handlers)

## T3. Update `apps/api/src/services/turn-processor.ts`

- [ ] Replace the SQL query in `tick()` (line 73-79) — join `thread_turn` → `conversation` table (after rename), not `thread`
- [ ] In `processTurn()` (reads thread row for sandbox/context info), split into two reads: (a) `conversation` row for `agentType`, `agentModel`, `workspaceId`, `projectId`; (b) `execution_context` row (via `getPrimaryExecutionContext`) for `sandboxId`, `sessionId`, `daemonToken`, `lockedBy`
- [ ] After turn completes, update status on `execution_context` row not `thread` row
- [ ] Update `triggerImmediate()` to accept `conversationId` instead of `threadId`

## T4. Update `apps/api/src/services/daemon-event.ts`

- [ ] In `processDaemonEvent()` (lookup by `daemonToken`), change DB query to look up `execution_context` by `daemonToken` instead of `thread` by `daemonToken` (currently column `thread.daemonToken`)
- [ ] After resolving `executionContextId`, join to `conversation_execution` to get `conversationId` for WebSocket broadcast channel
- [ ] Broadcast message on `conversation:${conversationId}` channel (update channel name from `thread:${threadId}`)

## T5. Update WebSocket broadcast channels

- [ ] Search `packages/realtime/` for all channel name patterns like `thread:` — update to `conversation:`
- [ ] Search `apps/api/src/` for `thread:${threadId}` or similar WebSocket emit patterns — update to `conversation:${conversationId}`
- [ ] Search `apps/web/src/hooks/` for WebSocket channel subscriptions — update to use `conversation:${conversationId}`

## T6. Update thread-turn schema references

- [ ] Read `packages/db/src/schema/thread-turn.ts` — if it has a FK to `thread.id`, determine if it should reference `conversation.id` or `execution_context.id` (turns are conversation-level, not execution-level)
- [ ] Update FK if needed: `thread_turn.thread_id` → `thread_turn.conversation_id` with FK to `conversation.id`
- [ ] Update all `thread_turn` queries in `turn-processor.ts` to use new column name

## T7. Add backward-compat shim exports

- [ ] In `apps/api/src/services/thread.ts`, add re-exports pointing to conversation service functions (wrap with original names for any callers not yet migrated)
- [ ] Add `@deprecated` JSDoc to all re-exports in `thread.ts` to mark for eventual removal

---

Total Estimate: 2 days
