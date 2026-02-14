# E04-S03: Tasks

## T1: Create `packages/realtime/src/channels/thread-channel.ts`

- [ ] Create `ThreadChannel` class (or module) for thread-specific event handling
- [ ] Define channel ID format: `thread:<threadId>`
- [ ] Implement `broadcastAgentOutput(threadId, message)` helper
- [ ] Implement `broadcastStatusChange(threadId, fromStatus, toStatus)` helper
- [ ] Implement `broadcastTurnComplete(threadId, sessionId)` helper
- [ ] Validate threadId format before broadcasting

## T2: Implement agent_output event broadcasting

- [ ] Map daemon `agent_output` events to `AgentOutputEvent` type
- [ ] Broadcast each message as it arrives (no buffering on the server side)
- [ ] Include message type (`assistant`, `tool_use`, `tool_result`) in broadcast
- [ ] Include message content and metadata
- [ ] Handle case where no clients are connected (no-op, don't error)

## T3: Implement status_change broadcasting

- [ ] Map thread status transitions to `StatusChangeEvent`
- [ ] Broadcast when thread moves between states (`queued`, `booting`, `working`, `awaiting_input`, `error`)
- [ ] Include previous and new status in event
- [ ] Include timestamp of transition

## T4: Implement turn_complete broadcasting with sessionId

- [ ] Broadcast `TurnCompleteEvent` when agent completes a turn
- [ ] Include `sessionId` for frontend to track session continuity
- [ ] Include final message summary if available
- [ ] Signal to frontend that input is now expected

## T5: Wire daemon-event route to broadcast via realtime

- [ ] Import channel manager in daemon event route handler
- [ ] After storing events in database, broadcast each event to `thread:<threadId>` channel
- [ ] Broadcast status changes from thread status updates
- [ ] Broadcast turn complete when `turn_complete` event is received
- [ ] Ensure broadcasting does not block the HTTP response (fire and forget)
- [ ] Handle channel manager unavailability gracefully (log warning, don't fail request)
