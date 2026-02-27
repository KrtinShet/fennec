# E03-S01 Tasks — Chat Layout

**Estimate:** 8 hours (1 day)

## T1. Chat Pages

- Create `app/chat/page.tsx` (global chat) and `app/projects/[id]/chat/page.tsx` (project chat)
- Both use the same `ChatLayout` component with different `projectId` context
- Global chat shows all threads; project chat filters by `projectId`

## T2. Thread Sidebar

- Left panel (280px) listing threads
- Shows title, last message preview, relative time
- Create thread button and delete thread button (with confirmation)
- Active thread highlighted with distinct background
- Sorted by last activity (most recent first)

## T3. Message Area

- Scrollable message list filling available height
- User messages right-aligned (or left with different background)
- Assistant messages with avatar/icon indicator
- Auto-scroll to bottom on new messages
- Scroll-to-bottom button appears when scrolled up

## T4. Input Box

- Text input with send button at the bottom of the message area
- Shift+Enter for newline, Enter to send
- Disabled state when agent is processing (visual indicator)
- Character count indicator for long messages

## T5. Thread Route

- `app/chat/[threadId]/page.tsx` — loads specific thread messages
- URL-based navigation between threads
- Deep-linkable thread URLs

## T6. Verification

- Chat page renders with sidebar and message area
- Can create a thread, see it in sidebar, click to load
- Input sends mock messages (before SSE integration)
- URL updates when switching threads
