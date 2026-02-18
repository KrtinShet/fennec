# E04-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Browsers can connect via WebSocket

- [x] `new WebSocket("ws://localhost:8889/ws/thread/123?token=...")` establishes connection
- [x] Connection upgrade completes without errors
- [x] Non-WebSocket requests to /ws return appropriate HTTP error

### AC2: Auth validation rejects unauthorized connections

- [x] Missing token closes connection with code 4001
- [x] Invalid token closes connection with code 4001
- [x] Expired session closes connection with code 4001
- [x] Valid token allows connection to proceed

### AC3: Channel routing works correctly

- [x] `/ws/thread/:id` subscribes to thread channel
- [x] `/ws/user` subscribes to user channel
- [x] Invalid channel paths close with code 4002
- [x] Disconnection removes from all channels

### AC4: Broadcasts reach connected clients

- [x] Events broadcast to a channel are received by all connected clients
- [x] Clients only receive events for channels they are subscribed to
- [x] Multiple clients on the same channel all receive the broadcast

### AC5: Health check provides monitoring data

- [x] `GET /ws/health` returns current connection count
- [x] Response includes active channel count
