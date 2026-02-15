# E09-S01: Tasks

## T1: Create thread chat panel component

- [x] Create `apps/web/src/components/thread/chat-panel.tsx`
- [x] Layout: message list (scrollable, flex-grow) + input box (fixed bottom)
- [x] Accept `threadId` prop and load messages via `useGetMessages(threadId)`
- [x] Subscribe to WebSocket channel for real-time message updates
- [x] Auto-scroll to bottom on new messages (with scroll-lock when user scrolls up)
- [x] Follow dark-first design with Fennec Orange accent

## T2: Render agent messages with streaming support

- [x] Create `apps/web/src/components/thread/message-list.tsx`
- [x] Render messages grouped by role (user, assistant, system)
- [x] For streaming messages: display incremental text as it arrives via WebSocket
- [x] Show typing indicator while agent is generating
- [x] Handle empty state (no messages yet)

## T3: Render tool_use events with collapsible detail view

- [x] Detect `tool_use` events in message stream
- [x] Show tool name as a header with expand/collapse toggle
- [x] When expanded: show tool input (JSON formatted) and output
- [x] Style tool calls distinctly from regular text (muted background, monospace)
- [x] Track tool execution duration if available

## T4: Show thread status indicator

- [x] Create `apps/web/src/components/thread/status-indicator.tsx`
- [x] Display status: `booting` (spinner), `working` (animated dots), `awaiting_input` (ready icon), `complete` (check)
- [x] Position at top of chat panel or in header
- [x] Update in real-time via WebSocket status events
- [x] Use Fennec Orange for active states

## T5: Implement send message action

- [x] Create message input with text area and send button
- [x] POST to `/api/threads/:id/dispatch` on submit
- [x] Disable input while sending (loading state)
- [x] Clear input on successful send
- [x] Show error toast on failure
- [x] Support Cmd/Ctrl+Enter to send
