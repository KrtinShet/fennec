# E38-S05 Acceptance Criteria

- [x] Migration script exists at `packages/db/src/migrations/migrate-thread-to-conversation.ts` and runs without error on dev DB
- [x] After migration: `SELECT COUNT(*) FROM conversation` equals `SELECT COUNT(*) FROM thread` on dev DB
- [x] After migration: `SELECT COUNT(*) FROM conversation_message` equals `SELECT COUNT(*) FROM thread_message` on dev DB
- [x] All `thread.sandboxId IS NOT NULL` rows have a corresponding `execution_context` row with matching `sandboxId`
- [x] All `conversation_execution` junction rows have `role = 'primary'`
- [x] Validation function exits with code 0 and reports 0 mismatches after migration
- [x] Running migration script a second time produces no new rows (idempotent)
- [x] Rollback script exists at `packages/db/src/migrations/rollback-conversation-to-thread.ts`
- [x] `--dry-run` flag on rollback script outputs SQL without executing (verified by checking row counts are unchanged)
- [x] Production deployment runbook appended to `migration-strategy.md` with 8+ steps

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
