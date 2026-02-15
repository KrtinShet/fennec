# E12-S05: Tasks

## T1: Create GET /api/threads/:id/session -- return full session data

- [x] Add route handler in `apps/api/src/routes/thread.ts`
- [x] Validate auth and thread access
- [x] Assemble session payload: sessionId, messages, repositoryUrl, branch, agentConfig
- [x] Include all thread messages in chronological order
- [x] Include agent configuration (model, agent type, system prompt, MCP config)
- [x] Return structured response matching the CLI's expected format

## T2: Create POST /api/threads/:id/messages/sync -- accept local transcript entries

- [x] Add route handler in `apps/api/src/routes/thread.ts`
- [x] Validate auth and thread access
- [x] Accept request body: `{ messages: Message[], sessionId: string, commitSha: string }`
- [x] Validate message format (role, content, timestamp required)
- [x] Store messages with `source = "local"` and `agentSessionId`
- [x] Record sync event in `sessionSync` table (direction="push", messageCount, commitSha)

## T3: Deduplicate messages by timestamp during sync

- [x] Before inserting, check for existing messages with matching timestamps
- [x] Use timestamp + role + content hash for deduplication key
- [x] Skip duplicate messages without error
- [x] Return count of actually inserted messages vs total received
- [x] Log deduplication stats for debugging

## T4: Store synced messages with source="local" and agentSessionId

- [x] Set `source = "local"` on all synced messages
- [x] Set `agentSessionId` from the request body
- [x] Preserve original message timestamps from the local session
- [x] Maintain correct message ordering within the thread
- [x] Update thread's `updatedAt` timestamp on sync

## T5: Broadcast sync_complete event via WebSocket

- [x] After successful message sync, broadcast to `thread:<threadId>` channel
- [x] Event format: `{ type: "sync_complete", source: "local", messageCount: N, commitSha: "..." }`
- [x] Connected web clients receive the notification and can refresh message list
- [x] Handle case where no WebSocket clients are connected (no-op)
- [x] Log broadcast for debugging
