# Thread → Conversation + Execution Context Migration Strategy

## Overview

This document outlines the 6-step rollout plan for migrating from the monolithic `thread` table to the separated `conversation` + `execution_context` + `conversation_execution` tables.

The strategy prioritizes zero-downtime migration with rollback capability at every step.

---

## Step 1: Add New Tables (Additive, No Breakage)

**Story:** E38-S01 (this story)

- Create `conversation`, `conversation_message`, `execution_context`, and `conversation_execution` tables via Drizzle schema + `pnpm db:push`
- No existing code is modified — the `thread` table continues to function as-is
- This step is purely additive and carries zero risk

**Rollback:** Drop the new tables (they contain no data yet).

---

## Step 2: Deploy Conversation Service with Dual-Write

**Story:** E38-S02

- Implement new service functions in `apps/api/src/services/conversation.ts` and `execution-context.ts`
- Modify existing thread operations to **dual-write**: every thread create/update also writes to the corresponding new table(s)
- New conversation + execution context records are created in parallel with thread records
- The `thread` table remains the source of truth for all reads

**Dual-write mapping:**
| Thread operation | Also writes to |
| --- | --- |
| `createThread()` | `conversation` + `execution_context` + `conversation_execution` |
| `updateThread()` (UI fields) | `conversation` |
| `updateSandboxStatus()` | `execution_context` |
| `acquireLock()` / `releaseLock()` | `execution_context` |
| `createMessage()` | `conversation_message` |
| `handleDaemonEvent()` (sessionId, sandbox) | `execution_context` |

**Rollback:** Remove dual-write code; new tables contain stale data but nothing reads from them.

---

## Step 3: Deploy Frontend Updates

**Story:** E38-S04

- Update frontend hooks (`apps/web/src/api/`) to read from new `conversation` endpoints
- Add new API routes that serve data from the `conversation` table
- Keep old thread endpoints alive (still reading from `thread` table) as fallback
- Feature flag or gradual rollout: new endpoints behind a flag, old endpoints as default

**Rollback:** Revert frontend to read from old thread endpoints.

---

## Step 4: Run Migration Script

**Story:** E38-S05

- Backfill script that populates `conversation`, `conversation_message`, `execution_context`, and `conversation_execution` from existing `thread` and `thread_message` data
- Run in batches (1000 rows per batch) to avoid locking
- Idempotent — can be re-run safely (uses `ON CONFLICT DO NOTHING`)
- Validate row counts match after migration

**Migration mapping:**

```
thread.id              → conversation.id (preserve IDs for URL compatibility)
thread.id              → execution_context.id (new UUID)
thread → conversation: title, workspaceId, projectId, type, status, messageCount,
                        lastMessagePreview, agentType, agentModel, createdAt, updatedAt
thread → execution_context: workspaceId, projectId, sandboxId, sandboxProvider,
                             sandboxStatus, bootingSubstatus, sessionId, daemonToken,
                             lockedBy, lockType, lockedAt, featureBranch,
                             diffFilesChanged, diffInsertions, diffDeletions
junction: conversation.id + execution_context.id → conversation_execution (role: primary)
```

**Rollback:** Truncate new tables and re-run if data is incorrect.

---

## Step 5: Switch All API Reads to New Tables

**Story:** E38-S03 (API service layer)

- Update all API service functions to read from `conversation` / `execution_context` instead of `thread`
- Remove dual-write — new tables are now the source of truth
- Keep `thread` table populated (read-only) for emergency rollback

**Rollback:** Revert API services to read from `thread` table.

---

## Step 6: Deprecate `thread` Table

**Story:** E38-S05 (final cleanup)

- Add `deprecated_at` timestamp column to `thread` table
- Set `deprecated_at = NOW()` on all rows
- Remove all `thread` imports from service files
- Keep the table for 1 sprint (as safety net)
- After 1 sprint with no issues, drop the `thread` and `thread_message` tables

**Rollback:** Remove `deprecated_at` column and restore `thread` reads.

---

## Rollback Plan Summary

| Step            | Risk Level | Rollback Action                  | Time to Rollback |
| --------------- | ---------- | -------------------------------- | ---------------- |
| 1. Add tables   | None       | Drop tables                      | < 1 min          |
| 2. Dual-write   | Low        | Remove dual-write code, redeploy | < 5 min          |
| 3. Frontend     | Low        | Revert frontend, redeploy        | < 5 min          |
| 4. Migration    | Low        | Truncate + re-run                | < 10 min         |
| 5. Switch reads | Medium     | Revert services to thread reads  | < 5 min          |
| 6. Deprecate    | Medium     | Restore thread imports           | < 10 min         |

## Key Principles

1. **Additive first** — New tables are created before any code changes
2. **Dual-write before switch** — Both old and new tables stay in sync during transition
3. **Preserve IDs** — Conversation IDs match thread IDs for URL compatibility
4. **Idempotent migration** — Backfill script can be re-run without side effects
5. **1-sprint grace period** — Old table kept alive for emergency rollback

---

## Production Deployment Runbook

Step-by-step instructions for running the thread-to-conversation migration in production.

### Prerequisites

- Database credentials with write access (`DATABASE_URL`)
- `pg_dump` available on the deployment machine
- All E38-S01 schema changes deployed (`pnpm db:push` completed)
- E38-S02/S03 dual-write code deployed and verified

### Steps

1. **Take full DB backup:**

   ```bash
   pg_dump -Fc -f backup.dump $DATABASE_URL
   ```

2. **Deploy schema** (additive -- adds new tables, no breakage):

   ```bash
   pnpm db:push
   ```

3. **Deploy API with dual-write code** (E38-S02/S03 already merged):
   - Verify dual-write is active by creating a test thread and checking that both `thread` and `conversation` tables have the new row.

4. **Run migration:**

   ```bash
   npx tsx packages/db/src/migrations/migrate-thread-to-conversation.ts
   ```

5. **Verify:** Migration log should show 0 mismatches in the validation step. If validation fails:
   - Check the specific mismatch IDs in the log output
   - Fix root cause, then re-run (script is idempotent)
   - If data is corrupted, rollback: `npx tsx packages/db/src/migrations/rollback-conversation-to-thread.ts --force`
   - Restore from backup if needed: `pg_restore -d $DATABASE_URL backup.dump`

6. **Deploy frontend update** (E38-S04):
   - Frontend now reads from `conversation` endpoints instead of `thread` endpoints.

7. **Monitor for 1 week** -- verify no regressions:
   - Check error rates on conversation endpoints
   - Verify message counts match between old and new tables
   - Monitor sandbox/execution_context lifecycle events

8. **Remove dual-write code + thread table deprecation** (E38-S05 cleanup sprint):
   - Remove dual-write from API services
   - Add `deprecated_at` column to `thread` table
   - After 1 additional sprint, drop `thread` and `thread_message` tables
