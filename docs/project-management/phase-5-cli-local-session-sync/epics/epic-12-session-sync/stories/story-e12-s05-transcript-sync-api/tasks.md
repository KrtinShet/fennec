# E12-S05: Tasks

## T1: Create GET /api/threads/:id/session -- return full session data

- [ ] Add route handler in `apps/api/src/routes/thread.ts`
- [ ] Validate auth and thread access
- [ ] Assemble session payload: sessionId, messages, repositoryUrl, branch, agentConfig
- [ ] Include all thread messages in chronological order
- [ ] Include agent configuration (model, agent type, system prompt, MCP config)
- [ ] Return structured response matching the CLI's expected format

## T2: Create POST /api/threads/:id/messages/sync -- accept local transcript entries

- [ ] Add route handler in `apps/api/src/routes/thread.ts`
- [ ] Validate auth and thread access
- [ ] Accept request body: `{ messages: Message[], sessionId: string, commitSha: string }`
- [ ] Validate message format (role, content, timestamp required)
- [ ] Store messages with `source = "local"` and `agentSessionId`
- [ ] Record sync event in `sessionSync` table (direction="push", messageCount, commitSha)

## T3: Deduplicate messages by timestamp during sync

- [ ] Before inserting, check for existing messages with matching timestamps
- [ ] Use timestamp + role + content hash for deduplication key
- [ ] Skip duplicate messages without error
- [ ] Return count of actually inserted messages vs total received
- [ ] Log deduplication stats for debugging

## T4: Store synced messages with source="local" and agentSessionId

- [ ] Set `source = "local"` on all synced messages
- [ ] Set `agentSessionId` from the request body
- [ ] Preserve original message timestamps from the local session
- [ ] Maintain correct message ordering within the thread
- [ ] Update thread's `updatedAt` timestamp on sync

## T5: Broadcast sync_complete event via WebSocket

- [ ] After successful message sync, broadcast to `thread:<threadId>` channel
- [ ] Event format: `{ type: "sync_complete", source: "local", messageCount: N, commitSha: "..." }`
- [ ] Connected web clients receive the notification and can refresh message list
- [ ] Handle case where no WebSocket clients are connected (no-op)
- [ ] Log broadcast for debugging
