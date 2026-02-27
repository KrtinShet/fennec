# E02-S03 Tasks — Agent-Chat Bridge

**Estimate:** 12 hours (2 days)

## T1. Chat Spawn Route

- `POST /api/chat/threads/:id/spawn` — spawns an agent via the agent-claude-code plugin
- Takes thread context (recent messages) as the prompt
- Returns `sessionId` for the spawned agent
- Saves spawn event to thread messages

## T2. SSE Stream Route

- `GET /api/chat/threads/:id/stream` — SSE endpoint that subscribes to the running agent's JSONL output
- Uses `parser.ts` `parseChunk()` to convert JSONL lines to `ParsedMessage`
- Emits SSE events:
  - `text_delta` — assistant text chunks
  - `tool_use_start` — tool name + call ID
  - `tool_result` — tool output
  - `status` — agent state changes
  - `done` — agent exited
  - `error` — failures
- Handles client disconnect gracefully (cleanup subscriptions)

## T3. Message Forward Route

- `POST /api/chat/threads/:id/send` — forwards user text to the running agent via `plugin.send(handle, message)`
- Also saves the user message to `chat_messages` table
- Returns error if no active agent for the thread

## T4. Context Builder

- Build the prompt from thread history — combine recent messages into a context string
- Include project context (repo path, recent decisions) if thread is project-scoped
- Limit context window to avoid exceeding token limits

## T5. Cleanup

- On agent exit, save final assistant message to `chat_messages`
- Update thread metadata with `claudeSessionId` for resume support
- Emit `done` SSE event to connected clients
- Clean up any in-memory subscriptions

## T6. Verification

- Spawn an agent from a thread, receive SSE events, send a follow-up message, see response stream back
- Test with running daemon + real Claude Code CLI
- Build passes: `pnpm build --filter @fennec/daemon`
