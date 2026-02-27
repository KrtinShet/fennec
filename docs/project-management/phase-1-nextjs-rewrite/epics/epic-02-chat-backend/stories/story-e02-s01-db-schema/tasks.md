# E02-S01 Tasks — Chat DB Schema

**Estimate:** 3 hours (0.5 days)

## T1. Schema

Add to `packages/db/src/schema.ts`:

- **`chat_threads`** table:
  - `id` — uuid, primary key
  - `projectId` — uuid, nullable, FK to projects
  - `title` — text
  - `createdAt` — timestamp
  - `updatedAt` — timestamp
  - `metadata` — jsonb
  - `claudeSessionId` — text, nullable

- **`chat_messages`** table:
  - `id` — uuid, primary key
  - `threadId` — uuid, FK to chat_threads
  - `role` — enum: 'user' | 'assistant' | 'system' | 'tool_use' | 'tool_result'
  - `content` — text
  - `toolName` — text, nullable
  - `toolCallId` — text, nullable
  - `metadata` — jsonb
  - `createdAt` — timestamp

## T2. Relations

- Add Drizzle relations: thread hasMany messages, thread belongsTo project (optional), message belongsTo thread

## T3. Migration

- Run `pnpm drizzle-kit generate` to create migration files
- Run `pnpm drizzle-kit push` to apply to database

## T4. Export Types

- Export inferred types (`ChatThread`, `ChatMessage`) from `packages/db` barrel export

## T5. Verification

- Tables exist in PostgreSQL
- TypeScript types are exported and usable
- `pnpm build --filter @fennec/db` passes
