# E04-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Agent output streams to browser in real-time

- [ ] Browser connected to `thread:<id>` channel receives `agent_output` events
- [ ] Events arrive within 100ms of daemon POST (no artificial delay)
- [ ] All message types (`assistant`, `tool_use`, `tool_result`) are broadcast

### AC2: Status changes are broadcast

- [ ] Connected clients receive `status_change` events when thread status transitions
- [ ] Events include both previous and new status
- [ ] Events have accurate timestamps

### AC3: Turn completion is signaled

- [ ] `turn_complete` event is broadcast when agent finishes
- [ ] Event includes `sessionId` for session continuity
- [ ] Frontend can use this signal to re-enable input

### AC4: Broadcasting does not affect API performance

- [ ] Daemon event HTTP response is not blocked by broadcasting
- [ ] Missing channel manager does not cause HTTP errors
- [ ] Broadcasting to channels with no connections is a no-op

### AC5: Events match the type definitions

- [ ] All broadcast events conform to the TypeScript types defined in E04-S01
- [ ] Events can be parsed by the frontend WebSocket client without errors
