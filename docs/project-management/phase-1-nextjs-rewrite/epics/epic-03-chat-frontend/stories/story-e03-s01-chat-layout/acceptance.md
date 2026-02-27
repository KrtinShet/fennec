# E03-S01 Acceptance Criteria — Chat Layout

- [x] Chat page accessible at `/chat` (global) and `/projects/[id]/chat` (project-scoped)
- [x] Thread sidebar lists threads with title, preview, and time
- [x] Clicking a thread loads its messages in the message area
- [x] Input box sends messages (disabled during agent processing)
- [x] URL updates when switching threads (`/chat/[threadId]`)
- [x] Build passes: `pnpm build --filter @fennec/web-next`
