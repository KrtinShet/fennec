# E02-S02 Tasks — Thread CRUD Routes

**Estimate:** 6 hours (1 day)

## T1. Store

Create `apps/daemon/src/stores/chat-store.ts` — `DrizzleChatStore` implementing:

- `createThread(projectId?, title, metadata?)` — create a new thread
- `listThreads(projectId?)` — list threads, optionally filtered by project
- `getThread(id)` — get a single thread by ID
- `updateThread(id, partial)` — update thread title, metadata, etc.
- `deleteThread(id)` — delete thread and cascade to messages
- `createMessage(threadId, role, content, metadata?)` — add a message to a thread
- `listMessages(threadId, limit?, offset?)` — list messages for a thread with pagination

## T2. Routes

Create `apps/daemon/src/routes/chat.ts` — `chatRoutes(store)`:

- `GET /api/chat/threads` — list threads (`?projectId` optional filter)
- `POST /api/chat/threads` — create thread
- `GET /api/chat/threads/:id` — get thread by ID
- `PATCH /api/chat/threads/:id` — update thread
- `DELETE /api/chat/threads/:id` — delete thread
- `GET /api/chat/threads/:id/messages` — list messages for thread
- `POST /api/chat/threads/:id/messages` — create message in thread

## T3. Wire Up

- Register `chatRoutes` in `server.ts`
- Add `DrizzleChatStore` to `stores/index.ts` exports
- Wire up in `createDaemon` with dependency injection

## T4. Validation

- Use Zod for request body validation on create/update endpoints
- Validate thread exists before creating messages
- Validate role enum values

## T5. Verification

- All routes work via curl/httpie against running daemon
- Tests pass: `pnpm test --filter @fennec/daemon`
- Build passes: `pnpm build --filter @fennec/daemon`
