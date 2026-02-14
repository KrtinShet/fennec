# E05-S02: Tasks

## T1: Update thread detail page to subscribe to thread channel

- [ ] Create `apps/web/src/hooks/use-thread-stream.ts` custom hook
- [ ] On thread page mount: connect to `thread:<threadId>` channel
- [ ] On thread page unmount: disconnect from channel
- [ ] Handle connection state in hook: `isConnected`, `isReconnecting`, `error`
- [ ] Show connection indicator in thread header (green dot = connected, yellow = reconnecting)
- [ ] Reconnect when thread ID changes (navigate between threads)

## T2: Render agent output incrementally as it streams

- [ ] Maintain local state for streaming messages (not yet in React Query cache)
- [ ] Append `agent_output` events to streaming message list
- [ ] Render streaming messages with typing indicator animation
- [ ] Merge streaming messages into React Query cache on `turn_complete`
- [ ] Handle `assistant` message type: render as markdown text
- [ ] Support incremental text append (token-by-token rendering if available)

## T3: Show tool_use / tool_result events with appropriate UI

- [ ] Render `tool_use` events with tool name badge and collapsible input JSON
- [ ] Render `tool_result` events with output content and success/error indicator
- [ ] Group `tool_use` + corresponding `tool_result` visually
- [ ] Show tool execution duration (time between use and result)
- [ ] Collapse tool details by default, expand on click
- [ ] Style tools with distinct visual treatment from regular messages

## T4: Show thread status transitions

- [ ] Display status badge in thread header: `booting`, `working`, `awaiting_input`, `error`
- [ ] Animate transitions between states
- [ ] Show `booting` state with loading spinner and "Setting up environment..."
- [ ] Show `working` state with pulsing indicator and "Agent is working..."
- [ ] Show `awaiting_input` state with enabled input field
- [ ] Show `error` state with error details and retry button
- [ ] Disable message input when thread is not in `awaiting_input` state

## T5: Auto-scroll to latest message

- [ ] Auto-scroll to bottom when new messages arrive
- [ ] Pause auto-scroll if user has scrolled up (reading history)
- [ ] Show "New messages" floating button when paused and new messages arrive
- [ ] Resume auto-scroll when user clicks "New messages" or scrolls to bottom
- [ ] Smooth scroll animation for new messages
- [ ] Handle rapid message arrival without jank (use requestAnimationFrame)
