# E38-S01 Task Breakdown

## T1. Audit current `thread` table responsibilities

- [ ] Read `packages/db/src/schema/thread.ts` and catalog every column: which columns are conversation-UI concerns (title, type, messageCount, lastMessagePreview) vs. execution-infrastructure concerns (sandboxId, sandboxProvider, sandboxStatus, bootingSubstatus, sessionId, daemonToken, lockedBy, lockType, lockedAt, featureBranch, diffFilesChanged/Insertions/Deletions)
- [ ] Read `apps/api/src/services/thread.ts`, `turn-processor.ts`, `queue.ts`, `sandbox-manager.ts`, `daemon-event.ts` — record every place `thread.sandboxId`, `thread.daemonToken`, `thread.lockedBy`, `thread.sessionId` are read/written
- [ ] Read `apps/web/src/api/thread.ts` and `apps/web/src/types/chat.ts` — record every frontend field that drives UI rendering vs. execution monitoring
- [ ] Document findings in `docs/project-management/phase-12-re-architecture/epics/epic-38-thread-execution-separation/thread-audit.md`

## T2. Design `conversation` schema

- [ ] Create `packages/db/src/schema/conversation.ts` with columns: `id` (uuid pk), `workspaceId` (fk → workspace), `projectId` (fk → project, nullable), `title` (text, nullable), `type` (conversationTypeEnum: freeform/planning/debug/brainstorm/meeting_notes), `status` (conversationStatusEnum: active/awaiting_input/complete/archived), `messageCount` (integer default 0), `lastMessagePreview` (text, nullable), `agentType` (agentTypeEnum, existing enum from thread.ts), `agentModel` (text, nullable), `createdAt`, `updatedAt`
- [ ] Add indexes: `conversation_workspace_id_idx`, `conversation_project_id_idx`
- [ ] Add `conversation_message` table mirroring existing `thread_message` structure but referencing `conversation.id`

## T3. Design `execution_context` schema

- [ ] Create `packages/db/src/schema/execution_context.ts` with columns: `id` (uuid pk), `workspaceId` (fk → workspace), `projectId` (fk → project, nullable), `status` (executionContextStatusEnum: idle/provisioning/booting/running/waiting/complete/error/archived), `sandboxId` (text, nullable), `sandboxProvider` (sandboxProviderEnum, reuse existing enum), `sandboxStatus` (sandboxStatusEnum, reuse existing enum), `bootingSubstatus` (text, nullable), `sessionId` (text, nullable), `daemonToken` (text, nullable), `lockedBy` (text, fk → user, nullable), `lockType` (lockTypeEnum, reuse existing enum), `lockedAt` (timestamp, nullable), `featureBranch` (text, nullable), `diffFilesChanged` (integer, nullable), `diffInsertions` (integer, nullable), `diffDeletions` (integer, nullable), `headless` (boolean default false — true when no conversation is linked), `createdAt`, `updatedAt`
- [ ] Add indexes: `ec_workspace_id_idx`, `ec_sandbox_id_idx`, `ec_locked_by_idx`

## T4. Design `conversation_execution` junction table

- [ ] Create `packages/db/src/schema/conversation_execution.ts` with columns: `id` (uuid pk), `conversationId` (fk → conversation, cascade delete), `executionContextId` (fk → execution_context, cascade delete), `role` (executionRoleEnum: primary/parallel/background), `createdAt`
- [ ] Add unique index on `(conversationId, executionContextId)`
- [ ] Add index on `conversationId` for efficient "get all executions for a conversation" lookups

## T5. Export new schemas and enums from `packages/db`

- [ ] Add all new schema files to `packages/db/src/schema/index.ts` exports
- [ ] Run `pnpm db:push` against local dev DB and verify tables are created without errors
- [ ] Verify no name collision with existing `thread_status` / `sandbox_status` enums — rename new enums if needed (e.g., `conversation_status`, `execution_context_status`)

## T6. Add shared TypeScript types to `@fennec/types`

- [ ] Create `packages/types/src/conversation.types.ts` with `Conversation`, `ConversationMessage`, `ConversationStatus`, `ConversationType` interfaces
- [ ] Create `packages/types/src/execution-context.types.ts` with `ExecutionContext`, `ExecutionContextStatus`, `ConversationExecution` interfaces
- [ ] Export from `packages/types/src/index.ts`
- [ ] Run `pnpm typecheck` to verify no errors

## T7. Write migration strategy document

- [ ] Create `docs/project-management/phase-12-re-architecture/epics/epic-38-thread-execution-separation/migration-strategy.md` documenting:
  - Step 1: Add new tables (additive, no breakage)
  - Step 2: Deploy conversation service (E38-S02) — dual-write to both thread and execution_context
  - Step 3: Deploy frontend updates (E38-S04) — read from new tables
  - Step 4: Run migration script (E38-S05) — populate new tables from existing thread data
  - Step 5: Switch all API reads to new tables
  - Step 6: Deprecate `thread` table (add `deprecated_at` column, keep for 1 sprint)
  - Rollback plan: revert to reading from `thread` table if new tables are empty

---

Total Estimate: 2 days
