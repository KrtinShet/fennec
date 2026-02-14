# E04-S04: Tasks

## T1: Create `packages/realtime/src/channels/user-channel.ts`

- [ ] Create `UserChannel` class (or module) for user-specific event handling
- [ ] Define channel ID format: `user:<userId>`
- [ ] Implement `broadcastThreadUpdate(userId, threadId, update)` helper
- [ ] Implement `broadcastTaskUpdate(userId, taskId, update)` helper
- [ ] Implement `broadcastSprintUpdate(userId, sprintId, update)` helper
- [ ] Implement `broadcastNotification(userId, notification)` for generic notifications

## T2: Implement thread status update notifications

- [ ] Broadcast when any thread owned by the user changes status
- [ ] Include thread ID, title, old status, new status in event
- [ ] Broadcast when new messages arrive on user's threads
- [ ] Support workspace-scoped notifications (user sees updates for their workspace)
- [ ] Aggregate rapid updates (debounce if multiple status changes within 1 second)

## T3: Implement task/sprint update notifications

- [ ] Broadcast when tasks assigned to the user are updated
- [ ] Include task ID, title, field changed, old value, new value
- [ ] Broadcast when sprint status changes (started, completed)
- [ ] Broadcast when tasks are added to or removed from sprints
- [ ] Filter notifications to relevant users only (assignees, watchers)

## T4: Wire API routes to broadcast user-level events

- [ ] After thread status mutations: broadcast to affected user channels
- [ ] After task mutations (create, update, delete): broadcast to assignees
- [ ] After sprint mutations: broadcast to workspace members
- [ ] Create a `broadcastToWorkspaceMembers(workspaceId, event)` utility
- [ ] Ensure broadcasting is non-blocking (does not slow API responses)
- [ ] Handle case where user has no active WebSocket connections (no-op)
