# E16-S03: Tasks

## T1: System message rendering (init, tool list, status changes)

- [ ] Create `system-message.tsx` component for non-user, non-assistant messages
- [ ] Render thread initialization messages (sandbox booted, repo cloned, tools available)
- [ ] Render tool list as a compact, styled list of available tools
- [ ] Render status change messages (e.g., "Thread marked complete", "Agent stopped")
- [ ] Use a subtle, distinct visual style (centered, muted colors, divider lines)

## T2: Tool call collapsible rendering with icon per tool type

- [ ] Create `tool-call-message.tsx` component for tool use messages
- [ ] Map tool types to icons: Edit (pencil), Bash (terminal), Read (eye), Write (file-plus), Glob (search), Grep (filter)
- [ ] Show tool name, file path (if applicable), and execution status in the header
- [ ] Make tool call details collapsible (collapsed by default for completed calls)
- [ ] Show tool input and output in the expanded view with syntax highlighting
- [ ] Show execution duration for each tool call

## T3: Diff rendering for file edits (before/after with syntax highlighting)

- [ ] Create `diff-viewer.tsx` component using a diff library (e.g., react-diff-viewer-continued)
- [ ] Render side-by-side or unified diff view for file edit tool calls
- [ ] Apply syntax highlighting based on file extension
- [ ] Show file path and line numbers
- [ ] Support dark theme styling for diff viewer
- [ ] Add toggle between side-by-side and unified view

## T4: Cost indicator per agent turn (tokens used, cost estimate)

- [ ] Create `cost-indicator.tsx` component
- [ ] Display input tokens, output tokens, and cost estimate per agent turn
- [ ] Use a compact, inline display (e.g., small text below the message)
- [ ] Show cumulative thread cost in the thread header
- [ ] Format cost as USD with appropriate precision (e.g., $0.0023)

## T5: Timestamp grouping and relative time display

- [ ] Create `message-timestamp.tsx` component
- [ ] Group messages by time period (Today, Yesterday, specific dates)
- [ ] Show relative timestamps on individual messages (e.g., "2 min ago", "1 hour ago")
- [ ] Switch to absolute timestamps for messages older than 24 hours
- [ ] Add timestamp dividers between date groups

## T6: Copy button for code blocks and messages

- [ ] Add copy button to all code blocks (appears on hover)
- [ ] Add copy button to assistant messages (copies full message text)
- [ ] Show "Copied!" feedback after clicking the copy button
- [ ] Use the clipboard API for copy functionality
- [ ] Ensure copy button does not interfere with text selection
