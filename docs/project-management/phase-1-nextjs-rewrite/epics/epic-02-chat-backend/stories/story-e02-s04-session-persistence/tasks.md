# E02-S04 Tasks — Session Persistence

**Estimate:** 6 hours (1 day)

## T1. Session Storage

- Store the Claude session ID (from agent-claude-code `spawn()`) in `chat_threads.claudeSessionId` column
- Update the session ID after each spawn
- Ensure session ID persists across daemon restarts (stored in DB)

## T2. Resume Logic

- When spawning in a thread that has a `claudeSessionId`, pass it to the agent-claude-code plugin `spawn()` via the `session.sessionId` field
- This triggers `--resume <id>` in the Claude Code CLI
- Handle case where session ID is stale or invalid (fall back to fresh spawn with context)

## T3. Thread History Sync

- On resume, include recent thread messages in the context so the agent has conversation history
- Handle the case where Claude's internal state may differ from stored messages
- De-duplicate messages that Claude already knows about vs. new context

## T4. Reconnect Route

- `GET /api/chat/threads/:id/reconnect` — if there's a running agent for this thread, return its `sessionId` and allow re-subscribing to the SSE stream
- Handles browser tab refresh gracefully
- Returns 404 if no active agent for the thread

## T5. Verification

- Start a chat, close browser, reopen, resume the conversation
- Agent remembers previous context
- SSE stream reconnects after browser refresh
- Build passes: `pnpm build --filter @fennec/daemon`
