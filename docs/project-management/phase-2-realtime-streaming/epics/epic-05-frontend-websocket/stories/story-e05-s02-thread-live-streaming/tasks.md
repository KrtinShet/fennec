# E05-S02: Tasks

## T1: Update thread detail page to subscribe to thread channel

- [x] Create `apps/web/src/hooks/use-thread-stream.ts` custom hook
- [x] On thread page mount: connect to `thread:<threadId>` channel
- [x] On thread page unmount: disconnect from channel
- [x] Handle connection state in hook: `isConnected`, `isReconnecting`, `error`
- [x] Show connection indicator in thread header (green dot = connected, yellow = reconnecting)
- [x] Reconnect when thread ID changes (navigate between threads)

## T2: Render agent output incrementally as it streams

- [x] Maintain local state for streaming messages (not yet in React Query cache)
- [x] Append `agent_output` events to streaming message list
- [x] Render streaming messages with typing indicator animation
- [x] Merge streaming messages into React Query cache on `turn_complete`
- [x] Handle `assistant` message type: render as markdown text
- [x] Support incremental text append (token-by-token rendering if available)

## T3: Show tool_use / tool_result events with appropriate UI

- [x] Render `tool_use` events with tool name badge and collapsible input JSON
- [x] Render `tool_result` events with output content and success/error indicator
- [x] Group `tool_use` + corresponding `tool_result` visually
- [x] Show tool execution duration (time between use and result)
- [x] Collapse tool details by default, expand on click
- [x] Style tools with distinct visual treatment from regular messages

## T4: Show thread status transitions

- [x] Display status badge in thread header: `booting`, `working`, `awaiting_input`, `error`
- [x] Animate transitions between states
- [x] Show `booting` state with loading spinner and "Setting up environment..."
- [x] Show `working` state with pulsing indicator and "Agent is working..."
- [x] Show `awaiting_input` state with enabled input field
- [x] Show `error` state with error details and retry button
- [x] Disable message input when thread is not in `awaiting_input` state

## T5: Auto-scroll to latest message

- [x] Auto-scroll to bottom when new messages arrive
- [x] Pause auto-scroll if user has scrolled up (reading history)
- [x] Show "New messages" floating button when paused and new messages arrive
- [x] Resume auto-scroll when user clicks "New messages" or scrolls to bottom
- [x] Smooth scroll animation for new messages
- [x] Handle rapid message arrival without jank (use requestAnimationFrame)
