# E38-S05 Task Breakdown

## T1. Audit data volume and dependencies

- [ ] Run `SELECT COUNT(*) FROM thread` and `SELECT COUNT(*) FROM thread_message` on dev DB — record counts
- [ ] Check FK references to `thread.id`: `SELECT table_name, column_name FROM information_schema.key_column_usage WHERE referenced_table_name = 'thread'` — identify tables that will need `conversationId` FK column added (likely: `task`, `thread_turn`, `sprint_task`, `activity`)
- [ ] Read `packages/db/src/schema/task.ts` — check if `task.threadId` FK references `thread.id`; plan to add `task.conversationId` FK column during migration
- [ ] Document all FK dependencies in a comment block at the top of the migration script

## T2. Write forward migration script

- [ ] Create `packages/db/src/migrations/migrate-thread-to-conversation.ts`
- [ ] Step 1: For each `thread` row, insert a `conversation` row preserving: `id` (same UUID), `workspaceId`, `projectId`, `title`, `type`, `status` (mapped: `working` → `awaiting_input`, `locked` → `active`), `messageCount`, `lastMessagePreview`, `agentType`, `agentModel`, `createdAt`, `updatedAt`
- [ ] Step 2: For each `thread_message` row, insert a `conversation_message` row with same `threadId` → `conversationId` mapping
- [ ] Step 3: For each `thread` row that has a `sandboxId`, insert an `execution_context` row with: `workspaceId`, `projectId`, `sandboxId`, `sandboxProvider`, `sandboxStatus`, `sessionId`, `daemonToken`, `lockedBy`, `lockType`, `lockedAt`, `featureBranch`, `diffFilesChanged`, `diffInsertions`, `diffDeletions`, `headless: false`, `status` mapped from `sandboxStatus`
- [ ] Step 4: For each (thread, execution_context) pair created in Step 3, insert `conversation_execution` row with `conversationId = thread.id`, `executionContextId = new_ec.id`, `role = 'primary'`
- [ ] Step 5: Update `task.conversationId` for all tasks that have `task.threadId` set (after adding `conversationId` column to `task` table in `packages/db/src/schema/task.ts`)
- [ ] Wrap all steps in a transaction — rollback entire migration if any step fails
- [ ] Log progress every 100 rows: `[migration] Migrated 100/4321 threads...`
- [ ] At end, log validation summary: counts of rows in source vs. destination tables

## T3. Write idempotency guard

- [ ] Before inserting any `conversation` row, check `SELECT 1 FROM conversation WHERE id = $threadId` — skip if already exists
- [ ] Use `INSERT ... ON CONFLICT DO NOTHING` for all inserts to make re-runs safe
- [ ] Add a `_migration_metadata` table (or a JSON column in workspace-settings) to record last successful migration run timestamp — prevent double-runs

## T4. Write rollback script

- [ ] Create `packages/db/src/migrations/rollback-conversation-to-thread.ts`
- [ ] Rollback is NOT a data deletion — instead it sets `task.threadId` back as the primary FK and stops new code from reading `conversation` table
- [ ] Document rollback as a code deploy toggle: set `FEATURE_CONVERSATION_SPLIT=false` env var → API services read from `thread` table again
- [ ] Add optional hard-delete rollback: `TRUNCATE conversation_execution, execution_context, conversation_message, conversation CASCADE` — only for dev environments, gated behind `--force` flag

## T5. Write data validation function

- [ ] After migration, run validation: for each workspace, assert `COUNT(conversation) == COUNT(thread)`, assert `COUNT(conversation_message) == COUNT(thread_message)`, assert all `task.conversationId IS NOT NULL` where `task.threadId IS NOT NULL`
- [ ] Log any mismatches as errors with specific IDs
- [ ] Exit with code 1 if any validation fails — prevents partial migrations being declared "done"

## T6. Test migration against dev DB

- [ ] Run `pnpm db:push` to ensure all new schemas are applied locally
- [ ] Run migration script: `npx tsx packages/db/src/migrations/migrate-thread-to-conversation.ts`
- [ ] Verify in Drizzle Studio: `SELECT COUNT(*) FROM conversation` equals original `SELECT COUNT(*) FROM thread`
- [ ] Verify `SELECT COUNT(*) FROM conversation_message` equals original `SELECT COUNT(*) FROM thread_message`
- [ ] Run rollback script with `--dry-run` flag — verify it outputs correct SQL without executing
- [ ] Re-run migration — verify idempotency (no duplicate rows inserted)

## T7. Write production deployment runbook

- [ ] Append to `migration-strategy.md` a step-by-step runbook for production:
  1. Take DB backup (`pg_dump`)
  2. Deploy new schema via `pnpm db:migrate` (additive, no breakage)
  3. Deploy API with dual-write code (E38-S02/S03)
  4. Run migration script on production DB
  5. Verify validation output: 0 mismatches
  6. Deploy frontend update (E38-S04)
  7. Remove dual-write code in next sprint
  8. Monitor for 1 week before deprecating `thread` table

---

Total Estimate: 2 days
