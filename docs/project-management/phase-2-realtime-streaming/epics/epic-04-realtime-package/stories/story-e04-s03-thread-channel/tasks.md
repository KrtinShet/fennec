# E04-S03: Tasks

## T1: Create `packages/realtime/src/channels/thread-channel.ts`

- [x] Create `ThreadChannel` class (or module) for thread-specific event handling
- [x] Define channel ID format: `thread:<threadId>`
- [x] Implement `broadcastAgentOutput(threadId, message)` helper
- [x] Implement `broadcastStatusChange(threadId, fromStatus, toStatus)` helper
- [x] Implement `broadcastTurnComplete(threadId, sessionId)` helper
- [x] Validate threadId format before broadcasting

## T2: Implement agent_output event broadcasting

- [x] Map daemon `agent_output` events to `AgentOutputEvent` type
- [x] Broadcast each message as it arrives (no buffering on the server side)
- [x] Include message type (`assistant`, `tool_use`, `tool_result`) in broadcast
- [x] Include message content and metadata
- [x] Handle case where no clients are connected (no-op, don't error)

## T3: Implement status_change broadcasting

- [x] Map thread status transitions to `StatusChangeEvent`
- [x] Broadcast when thread moves between states (`queued`, `booting`, `working`, `awaiting_input`, `error`)
- [x] Include previous and new status in event
- [x] Include timestamp of transition

## T4: Implement turn_complete broadcasting with sessionId

- [x] Broadcast `TurnCompleteEvent` when agent completes a turn
- [x] Include `sessionId` for frontend to track session continuity
- [x] Include final message summary if available
- [x] Signal to frontend that input is now expected

## T5: Wire daemon-event route to broadcast via realtime

- [x] Import channel manager in daemon event route handler
- [x] After storing events in database, broadcast each event to `thread:<threadId>` channel
- [x] Broadcast status changes from thread status updates
- [x] Broadcast turn complete when `turn_complete` event is received
- [x] Ensure broadcasting does not block the HTTP response (fire and forget)
- [x] Handle channel manager unavailability gracefully (log warning, don't fail request)
