# E38-S03 Task Breakdown

## T1. Create `apps/api/src/services/conversation.ts`

- [x] Copy `apps/api/src/services/thread.ts` as starting point
- [x] Change all `thread` table references to `conversation` table (from new schema in `packages/db/src/schema/conversation.ts`)
- [x] Change all `threadMessage` references to `conversation_message` table
- [x] Remove all sandbox/lock columns from every update call: drop `sandboxId`, `sandboxProvider`, `sandboxStatus`, `bootingSubstatus`, `sessionId`, `daemonToken`, `lockedBy`, `lockType`, `lockedAt`, `featureBranch`, `diffFilesChanged`, `diffInsertions`, `diffDeletions`
- [x] Rename all functions: `getThreadsByProject` -> `getConversationsByProject`, `getThreadById` -> `getConversationById`, `createThread` -> `createConversation`, `updateThread` -> `updateConversation`, `deleteThread` -> `deleteConversation`, `archiveThread` -> `archiveConversation`, `createMessage` -> `createConversationMessage`, `getMessagesByThread` -> `getMessagesByConversation`
- [x] Keep lock functions (`acquireLock`, `releaseLock`, `isThreadLocked`, `validateLockEligibility`) but update them to operate on `execution_context` table -- import from `execution-context.ts` service instead

## T2. Create `apps/api/src/routes/conversation.ts`

- [x] Copy `apps/api/src/routes/thread.ts` as starting point
- [x] Replace all service imports: `import * as ThreadService from "../services/thread"` -> `import * as ConversationService from "../services/conversation"`
- [x] Keep URL paths identical for backward compatibility: `GET /api/projects/:projectId/threads` still works but delegates to `ConversationService.getConversationsByProject`
- [x] Add new canonical paths: `GET /api/projects/:projectId/conversations`, etc.
- [x] Thread dispatch endpoint (`POST /api/projects/:projectId/threads/:threadId/dispatch`) -- update to create a turn linked to a `conversationId` and optionally resolve `executionContextId`
- [x] Mount both old and new route paths in `apps/api/src/index.ts` (old paths forward to same handlers)

## T3. Update `apps/api/src/services/turn-processor.ts`

- [x] In `executeTurn()`, after fetching thread row, also fetch primary execution context via `getPrimaryExecutionContext` for dual-read
- [x] For lock check: prefer `execCtx.lockedBy` over `threadRow.lockedBy` when execution context exists
- [x] For sandbox provisioning: prefer `execCtx.sandboxStatus` over `threadRow.sandboxStatus`; update execution_context row when it exists, always update thread row for backward compat
- [x] For `sessionId` in daemon message: prefer `execCtx.sessionId` over `threadRow.sessionId`
- Note: `tick()` SQL query still joins `thread_turn` to `thread` -- kept as-is since thread_turn FK still references thread.id (deferred to T6/E38-S05)
- Note: `triggerImmediate()` signature unchanged -- thread_turn still uses threadId during migration

## T4. Update `apps/api/src/services/daemon-event.ts`

- [x] In transaction, look up execution_context via conversation_execution junction table using threadId as conversationId
- [x] For sandbox status on terminal events: prefer updating execution_context if it exists, always update thread for backward compat
- [x] For sessionId persistence: write to both execution_context and thread when execution_context exists
- [x] Thread messageCount and lastMessagePreview updates preserved for backward compat
- Note: Broadcast channels remain `thread:threadId` during migration (deferred to T5/E38-S04)

## T5. Update WebSocket broadcast channels

- [x] Deferred to E38-S04 -- channels remain `thread:threadId` during migration window. The frontend will handle the transition.

## T6. Update thread-turn schema references

- [x] Deferred to E38-S05 -- FK rename (`thread_turn.thread_id` -> `thread_turn.conversation_id`) requires DB migration. Will be handled during data migration phase.

## T7. Add backward-compat shim exports

- [x] In `apps/api/src/services/thread.ts`, added re-exports pointing to conversation service functions for gradual migration
- [x] Added `@deprecated` JSDoc to all re-exports in `thread.ts` to mark for eventual removal

---

Total Estimate: 2 days
