# E08-S01: Tasks

## T1: Add session tracking columns to thread table

- [x] Add `sessionId` column (text, nullable) -- current Claude Code session ID
- [x] Add `sandboxId` column (text, nullable) -- current sandbox instance ID
- [x] Add `sandboxProvider` column (text, nullable) -- "e2b" | "docker" | "daytona"
- [x] Default all new columns to null

## T2: Add session locking columns to thread table

- [x] Add `lockedBy` column (uuid, nullable, FK to user table) -- user who holds the lock
- [x] Add `lockType` column (text, nullable) -- "local" | "cloud" | null
- [x] Add `lockedAt` column (timestamp, nullable) -- when the lock was acquired
- [x] Add index on `lockedBy` for efficient lock queries

## T3: Create sessionSync table

- [x] Create `packages/db/src/schema/session-sync.ts`
- [x] Define `sessionSync` table with columns:
  - `id` (uuid, primary key)
  - `threadId` (uuid, FK to thread)
  - `userId` (uuid, FK to user)
  - `direction` (text: "upload" | "download")
  - `sessionId` (text)
  - `commitSha` (text, nullable)
  - `messageCount` (integer)
  - `createdAt` (timestamp, default now)
- [x] Add index on `threadId` and `userId`
- [x] Export from `packages/db/src/schema/index.ts`

## T4: Add source tracking to threadMessage table

- [x] Add `source` column (text, default "web") -- "web" | "cloud" | "local" | "system"
- [x] Add `agentSessionId` column (text, nullable) -- which session produced this message
- [x] Update existing message insertion logic to set source appropriately

## T5: Update thread status enum

- [x] Add `awaiting_input` to thread status values
- [x] Add `locked` to thread status values
- [x] Update status enum/type definition in `packages/types`
- [x] Verify existing code handles new status values gracefully

## T6: Run migration and update types

- [x] Generate Drizzle migration for all schema changes
- [x] Run migration against local PostgreSQL
- [x] Update shared TypeScript types in `packages/types/src/thread.ts`
- [x] Verify `pnpm typecheck` passes with zero errors
- [x] Test migration on fresh database (clean slate)
