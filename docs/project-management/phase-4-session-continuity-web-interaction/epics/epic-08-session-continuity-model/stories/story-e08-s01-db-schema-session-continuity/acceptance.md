# E08-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: All new columns exist in DB

- [ ] `thread` table has `sessionId`, `sandboxId`, `sandboxProvider`, `lockedBy`, `lockType`, `lockedAt` columns
- [ ] `threadMessage` table has `source` and `agentSessionId` columns
- [ ] `sessionSync` table exists with all specified columns
- [ ] All foreign keys are enforced

### AC2: Drizzle types compile

- [ ] `pnpm typecheck` passes with zero errors across all packages
- [ ] Drizzle schema matches the database state
- [ ] Shared types in `packages/types` reflect the new columns

### AC3: Migration runs cleanly

- [ ] Migration applies to existing database without data loss
- [ ] Migration applies to fresh database without errors
- [ ] Rollback path exists (down migration)

### AC4: Thread status enum is extended

- [ ] `awaiting_input` is a valid thread status value
- [ ] `locked` is a valid thread status value
- [ ] Existing status values still work (no breaking changes)
