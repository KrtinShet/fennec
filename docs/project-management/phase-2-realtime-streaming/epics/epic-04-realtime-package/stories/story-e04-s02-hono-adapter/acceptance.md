# E04-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Browsers can connect via WebSocket

- [ ] `new WebSocket("ws://localhost:3001/ws/thread/123?token=...")` establishes connection
- [ ] Connection upgrade completes without errors
- [ ] Non-WebSocket requests to /ws return appropriate HTTP error

### AC2: Auth validation rejects unauthorized connections

- [ ] Missing token closes connection with code 4001
- [ ] Invalid token closes connection with code 4001
- [ ] Expired session closes connection with code 4001
- [ ] Valid token allows connection to proceed

### AC3: Channel routing works correctly

- [ ] `/ws/thread/:id` subscribes to thread channel
- [ ] `/ws/user` subscribes to user channel
- [ ] Invalid channel paths close with code 4002
- [ ] Disconnection removes from all channels

### AC4: Broadcasts reach connected clients

- [ ] Events broadcast to a channel are received by all connected clients
- [ ] Clients only receive events for channels they are subscribed to
- [ ] Multiple clients on the same channel all receive the broadcast

### AC5: Health check provides monitoring data

- [ ] `GET /ws/health` returns current connection count
- [ ] Response includes active channel count
