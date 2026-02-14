# E09-S01: Tasks

## T1: Create thread chat panel component

- [ ] Create `apps/web/src/components/thread/chat-panel.tsx`
- [ ] Layout: message list (scrollable, flex-grow) + input box (fixed bottom)
- [ ] Accept `threadId` prop and load messages via `useGetMessages(threadId)`
- [ ] Subscribe to WebSocket channel for real-time message updates
- [ ] Auto-scroll to bottom on new messages (with scroll-lock when user scrolls up)
- [ ] Follow dark-first design with Fennec Orange accent

## T2: Render agent messages with streaming support

- [ ] Create `apps/web/src/components/thread/message-list.tsx`
- [ ] Render messages grouped by role (user, assistant, system)
- [ ] For streaming messages: display incremental text as it arrives via WebSocket
- [ ] Show typing indicator while agent is generating
- [ ] Handle empty state (no messages yet)

## T3: Render tool_use events with collapsible detail view

- [ ] Detect `tool_use` events in message stream
- [ ] Show tool name as a header with expand/collapse toggle
- [ ] When expanded: show tool input (JSON formatted) and output
- [ ] Style tool calls distinctly from regular text (muted background, monospace)
- [ ] Track tool execution duration if available

## T4: Show thread status indicator

- [ ] Create `apps/web/src/components/thread/status-indicator.tsx`
- [ ] Display status: `booting` (spinner), `working` (animated dots), `awaiting_input` (ready icon), `complete` (check)
- [ ] Position at top of chat panel or in header
- [ ] Update in real-time via WebSocket status events
- [ ] Use Fennec Orange for active states

## T5: Implement send message action

- [ ] Create message input with text area and send button
- [ ] POST to `/api/threads/:id/dispatch` on submit
- [ ] Disable input while sending (loading state)
- [ ] Clear input on successful send
- [ ] Show error toast on failure
- [ ] Support Cmd/Ctrl+Enter to send
