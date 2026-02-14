# E12-S05: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Session data endpoint returns complete payload

- [ ] GET /api/threads/:id/session returns sessionId, messages, repoUrl, branch, agentConfig
- [ ] Messages are in chronological order
- [ ] Response includes all data needed for CLI pull (no additional API calls required)
- [ ] Unauthorized requests return 401

### AC2: Message sync correctly stores local entries

- [ ] POST /api/threads/:id/messages/sync stores messages with source="local"
- [ ] Messages appear in the thread's message history after sync
- [ ] Sync records are created in the sessionSync table
- [ ] agentSessionId is preserved on synced messages

### AC3: Deduplication prevents duplicate messages

- [ ] Pushing the same messages twice does not create duplicates
- [ ] Response indicates how many messages were actually inserted
- [ ] Deduplication uses timestamp + role + content hash

### AC4: WebSocket notifies connected clients

- [ ] Connected web clients receive sync_complete event after push
- [ ] Event includes message count and commit SHA
- [ ] Web UI can refresh thread view to show locally-added messages
