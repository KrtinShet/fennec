# E03-S04 Tasks — Streaming + Thread Management

**Estimate:** 8 hours (1 day)

## T1. SSE Streaming Hook

- Create `hooks/useChatStream.ts`
- Connect to `GET /api/chat/threads/:id/stream` via `EventSource` or `fetch` + `ReadableStream`
- Handle SSE events:
  - `text_delta` — append to current assistant message
  - `tool_use_start` — create new tool card
  - `tool_result` — update tool card with result
  - `done` — finalize message
  - `error` — show error in UI
- `AbortController` for cancel support

## T2. Spawn + Stream

- When user sends first message in a new thread, POST to `/api/chat/threads/:id/spawn`, then subscribe to SSE stream
- Subsequent messages use `POST /api/chat/threads/:id/send`
- Handle edge case: user sends message while previous is still streaming

## T3. Real-time Rendering

- Messages render incrementally as SSE events arrive
- Text appears word by word (not batched)
- Tool calls appear as they start (header first, output fills in)
- Streaming cursor animation (pulsing dot) while agent is working
- Reference: sf-builder `useSendMessage`

## T4. Thread Management

- Create thread: title auto-generated from first message content
- Rename thread: inline edit by clicking thread title
- Delete thread: confirmation dialog before deletion
- Switch thread: sidebar click loads thread messages from API
- React Query cache invalidation on thread mutations

## T5. Cancel Button

- "Stop" button appears during streaming (replaces send button)
- Calls `AbortController.abort()` to stop SSE stream
- Optionally kills the running agent via `DELETE /api/agents/:id`
- UI resets to ready state after cancel

## T6. Verification

- Send a message, see streaming response render in real-time
- Create/rename/delete threads via UI
- Cancel mid-stream stops the response
- Multiple threads work independently
- Build passes: `pnpm build --filter @fennec/web-next`
