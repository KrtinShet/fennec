# E16-S03: Message List Polish

## Description

Polish the message list rendering to support system messages, collapsible tool calls with icons, diff rendering with syntax highlighting, cost indicators per agent turn, timestamp grouping, and copy buttons for code blocks and messages.

## Sprint

SPR-08 (Week 15 Day 3-5)

## Dependencies

E16-S01 (split panel layout), E16-S02 (thread header).

## Deliverables

- System message rendering (init, tool list, status changes)
- Collapsible tool call rendering with per-tool-type icons
- Diff rendering with syntax highlighting (before/after)
- Cost indicator per agent turn
- Timestamp grouping and relative time display
- Copy button for code blocks and messages

## Files Modified/Created

- `apps/web/src/components/thread/message-list.tsx` (updated)
- `apps/web/src/components/thread/system-message.tsx` (new)
- `apps/web/src/components/thread/tool-call-message.tsx` (new)
- `apps/web/src/components/thread/diff-viewer.tsx` (new)
- `apps/web/src/components/thread/cost-indicator.tsx` (new)
- `apps/web/src/components/thread/message-timestamp.tsx` (new)
