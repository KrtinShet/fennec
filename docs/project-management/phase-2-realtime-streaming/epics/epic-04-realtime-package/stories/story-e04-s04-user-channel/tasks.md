# E04-S04: Tasks

## T1: Create `packages/realtime/src/channels/user-channel.ts`

- [x] Create `UserChannel` class (or module) for user-specific event handling
- [x] Define channel ID format: `user:<userId>`
- [x] Implement `broadcastThreadUpdate(userId, threadId, update)` helper
- [x] Implement `broadcastTaskUpdate(userId, taskId, update)` helper
- [x] Implement `broadcastSprintUpdate(userId, sprintId, update)` helper
- [x] Implement `broadcastNotification(userId, notification)` for generic notifications

## T2: Implement thread status update notifications

- [x] Broadcast when any thread owned by the user changes status
- [x] Include thread ID, title, old status, new status in event
- [x] Broadcast when new messages arrive on user's threads
- [x] Support workspace-scoped notifications (user sees updates for their workspace)
- [x] Aggregate rapid updates (debounce if multiple status changes within 1 second)

## T3: Implement task/sprint update notifications

- [x] Broadcast when tasks assigned to the user are updated
- [x] Include task ID, title, field changed, old value, new value
- [x] Broadcast when sprint status changes (started, completed)
- [x] Broadcast when tasks are added to or removed from sprints
- [x] Filter notifications to relevant users only (assignees, watchers)

## T4: Wire API routes to broadcast user-level events

- [x] After thread status mutations: broadcast to affected user channels
- [x] After task mutations (create, update, delete): broadcast to assignees
- [x] After sprint mutations: broadcast to workspace members
- [x] Create a `broadcastToWorkspaceMembers(workspaceId, event)` utility
- [x] Ensure broadcasting is non-blocking (does not slow API responses)
- [x] Handle case where user has no active WebSocket connections (no-op)
