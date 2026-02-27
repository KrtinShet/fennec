# E02-S01 Acceptance Criteria — Chat DB Schema

- [x] `chat_threads` and `chat_messages` tables exist in PostgreSQL
- [x] Thread can be associated with a project or be global (`projectId` nullable)
- [x] Messages have role, content, and optional tool metadata (`toolName`, `toolCallId`)
- [x] Drizzle types (`ChatThread`, `ChatMessage`) are exported from `@fennec/db`
- [x] Build passes: `pnpm build --filter @fennec/db`
