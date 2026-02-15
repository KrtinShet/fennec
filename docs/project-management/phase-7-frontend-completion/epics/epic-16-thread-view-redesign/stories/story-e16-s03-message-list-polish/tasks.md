# E16-S03: Tasks

## T1: System message rendering (init, tool list, status changes)

- [x] Create `system-message.tsx` component for non-user, non-assistant messages
- [x] Render thread initialization messages (sandbox booted, repo cloned, tools available)
- [x] Render tool list as a compact, styled list of available tools
- [x] Render status change messages (e.g., "Thread marked complete", "Agent stopped")
- [x] Use a subtle, distinct visual style (centered, muted colors, divider lines)

## T2: Tool call collapsible rendering with icon per tool type

- [x] Create `tool-call-message.tsx` component for tool use messages
- [x] Map tool types to icons: Edit (pencil), Bash (terminal), Read (eye), Write (file-plus), Glob (search), Grep (filter)
- [x] Show tool name, file path (if applicable), and execution status in the header
- [x] Make tool call details collapsible (collapsed by default for completed calls)
- [x] Show tool input and output in the expanded view with syntax highlighting
- [x] Show execution duration for each tool call

## T3: Diff rendering for file edits (before/after with syntax highlighting)

- [x] Create `diff-viewer.tsx` component using a diff library (e.g., react-diff-viewer-continued)
- [x] Render side-by-side or unified diff view for file edit tool calls
- [x] Apply syntax highlighting based on file extension
- [x] Show file path and line numbers
- [x] Support dark theme styling for diff viewer
- [x] Add toggle between side-by-side and unified view

## T4: Cost indicator per agent turn (tokens used, cost estimate)

- [x] Create `cost-indicator.tsx` component
- [x] Display input tokens, output tokens, and cost estimate per agent turn
- [x] Use a compact, inline display (e.g., small text below the message)
- [x] Show cumulative thread cost in the thread header
- [x] Format cost as USD with appropriate precision (e.g., $0.0023)

## T5: Timestamp grouping and relative time display

- [x] Create `message-timestamp.tsx` component
- [x] Group messages by time period (Today, Yesterday, specific dates)
- [x] Show relative timestamps on individual messages (e.g., "2 min ago", "1 hour ago")
- [x] Switch to absolute timestamps for messages older than 24 hours
- [x] Add timestamp dividers between date groups

## T6: Copy button for code blocks and messages

- [x] Add copy button to all code blocks (appears on hover)
- [x] Add copy button to assistant messages (copies full message text)
- [x] Show "Copied!" feedback after clicking the copy button
- [x] Use the clipboard API for copy functionality
- [x] Ensure copy button does not interfere with text selection
