# E05-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Live agent output renders as it streams

- [ ] Opening a thread with an active agent shows output appearing incrementally
- [ ] No page refresh or polling is needed to see new messages
- [ ] Messages render within 200ms of server broadcast

### AC2: Tool use/result events display correctly

- [ ] `tool_use` shows tool name and collapsible input
- [ ] `tool_result` shows output with success/error indicator
- [ ] Tools are visually grouped and distinct from regular messages

### AC3: Thread status is visible and accurate

- [ ] Status badge reflects current thread state in real-time
- [ ] `booting` shows loading indicator
- [ ] `working` shows active indicator
- [ ] `awaiting_input` enables the message input field
- [ ] `error` shows error details with retry option

### AC4: Auto-scroll works intuitively

- [ ] New messages auto-scroll the view to the bottom
- [ ] Scrolling up pauses auto-scroll
- [ ] "New messages" button appears when paused with incoming messages
- [ ] Clicking the button resumes auto-scroll

### AC5: No polling required

- [ ] Thread view works entirely via WebSocket -- no polling fallback needed
- [ ] React Query cache is updated via WebSocket events
- [ ] Page reload fetches current state, then WebSocket takes over
