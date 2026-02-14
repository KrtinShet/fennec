# E05-S02: Thread View Live Streaming

## Description

Update the thread detail page to subscribe to the thread channel and render agent output incrementally as it streams. Show tool use and tool result events with appropriate UI, display thread status transitions, and auto-scroll to the latest message.

## Sprint

SPR-03 (Week 6 Day 1-2)

## Dependencies

- E05-S01 (WebSocket client must be upgraded)

## Deliverables

- Updated thread detail page with live streaming
- Incremental message rendering
- Tool use/result UI components
- Status indicator and auto-scroll

## Files Modified/Created

- `apps/web/src/components/thread/` (thread detail components)
- `apps/web/src/hooks/use-thread-stream.ts` (new hook)
