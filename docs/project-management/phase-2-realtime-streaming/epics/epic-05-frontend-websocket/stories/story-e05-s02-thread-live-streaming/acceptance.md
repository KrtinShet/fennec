# E05-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Live agent output renders as it streams

- [x] Opening a thread with an active agent shows output appearing incrementally
- [x] No page refresh or polling is needed to see new messages
- [x] Messages render within 200ms of server broadcast

### AC2: Tool use/result events display correctly

- [x] `tool_use` shows tool name and collapsible input
- [x] `tool_result` shows output with success/error indicator
- [x] Tools are visually grouped and distinct from regular messages

### AC3: Thread status is visible and accurate

- [x] Status badge reflects current thread state in real-time
- [x] `booting` shows loading indicator
- [x] `working` shows active indicator
- [x] `awaiting_input` enables the message input field
- [x] `error` shows error details with retry option

### AC4: Auto-scroll works intuitively

- [x] New messages auto-scroll the view to the bottom
- [x] Scrolling up pauses auto-scroll
- [x] "New messages" button appears when paused with incoming messages
- [x] Clicking the button resumes auto-scroll

### AC5: No polling required

- [x] Thread view works entirely via WebSocket -- no polling fallback needed
- [x] React Query cache is updated via WebSocket events
- [x] Page reload fetches current state, then WebSocket takes over
