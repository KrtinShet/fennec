# E08-S01: Tasks

## T1: Add session tracking columns to thread table

- [ ] Add `sessionId` column (text, nullable) -- current Claude Code session ID
- [ ] Add `sandboxId` column (text, nullable) -- current sandbox instance ID
- [ ] Add `sandboxProvider` column (text, nullable) -- "e2b" | "docker" | "daytona"
- [ ] Default all new columns to null

## T2: Add session locking columns to thread table

- [ ] Add `lockedBy` column (uuid, nullable, FK to user table) -- user who holds the lock
- [ ] Add `lockType` column (text, nullable) -- "local" | "cloud" | null
- [ ] Add `lockedAt` column (timestamp, nullable) -- when the lock was acquired
- [ ] Add index on `lockedBy` for efficient lock queries

## T3: Create sessionSync table

- [ ] Create `packages/db/src/schema/session-sync.ts`
- [ ] Define `sessionSync` table with columns:
  - `id` (uuid, primary key)
  - `threadId` (uuid, FK to thread)
  - `userId` (uuid, FK to user)
  - `direction` (text: "upload" | "download")
  - `sessionId` (text)
  - `commitSha` (text, nullable)
  - `messageCount` (integer)
  - `createdAt` (timestamp, default now)
- [ ] Add index on `threadId` and `userId`
- [ ] Export from `packages/db/src/schema/index.ts`

## T4: Add source tracking to threadMessage table

- [ ] Add `source` column (text, default "web") -- "web" | "cloud" | "local" | "system"
- [ ] Add `agentSessionId` column (text, nullable) -- which session produced this message
- [ ] Update existing message insertion logic to set source appropriately

## T5: Update thread status enum

- [ ] Add `awaiting_input` to thread status values
- [ ] Add `locked` to thread status values
- [ ] Update status enum/type definition in `packages/types`
- [ ] Verify existing code handles new status values gracefully

## T6: Run migration and update types

- [ ] Generate Drizzle migration for all schema changes
- [ ] Run migration against local PostgreSQL
- [ ] Update shared TypeScript types in `packages/types/src/thread.ts`
- [ ] Verify `pnpm typecheck` passes with zero errors
- [ ] Test migration on fresh database (clean slate)
