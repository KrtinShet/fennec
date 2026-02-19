# E38-S01 Acceptance Criteria

- [x] `packages/db/src/schema/conversation.ts` exists with all required columns and indexes
- [x] `packages/db/src/schema/execution_context.ts` exists with all sandbox/lock/daemon columns separated from conversation columns
- [x] `packages/db/src/schema/conversation_execution.ts` junction table exists with role enum and unique index
- [x] All three schemas are exported from `packages/db/src/schema/index.ts`
- [ ] `pnpm db:push` completes without errors — tables visible in Drizzle Studio (requires running PostgreSQL)
- [x] `packages/types/src/conversation.types.ts` and `execution-context.types.ts` exist and export correct interfaces
- [x] `pnpm typecheck` passes with no errors
- [x] Migration strategy document exists with rollback plan covering at least 6 deployment steps
- [x] Thread audit document identifies at least 15 specific callsites that reference sandbox/lock columns on `thread` table
- [x] No existing functionality is broken — all 275+ tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
