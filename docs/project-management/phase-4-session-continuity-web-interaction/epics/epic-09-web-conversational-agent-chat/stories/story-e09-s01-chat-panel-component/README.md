# E09-S01: Chat Panel Component

## Description

Create the main chat panel component for thread views. This includes a scrollable message list, a message input box, streaming support for agent responses, and thread status indicators. Users can send messages and see real-time agent output.

## Sprint

SPR-04 (Week 7 Day 4-5)

## Dependencies

- E08 (Session Continuity Model) -- thread status machine
- E04 (Realtime WebSocket) -- streaming agent output

## Deliverables

- Chat panel component with message list and input
- Streaming text display for agent responses
- Thread status indicator (booting, working, awaiting_input)
- Send message action wired to dispatch endpoint

## Files Modified/Created

- `apps/web/src/components/thread/chat-panel.tsx`
- `apps/web/src/components/thread/message-list.tsx`
- `apps/web/src/components/thread/message-input.tsx`
- `apps/web/src/components/thread/status-indicator.tsx`
