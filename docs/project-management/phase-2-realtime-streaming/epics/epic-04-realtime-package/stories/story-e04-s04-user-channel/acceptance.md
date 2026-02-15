# E04-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users receive thread status notifications

- [x] Browser connected to `user:<id>` channel receives thread status updates
- [x] Updates include thread title, old status, and new status
- [x] Only threads relevant to the user are included

### AC2: Task and sprint updates are broadcast

- [x] Task assignments and status changes trigger user notifications
- [x] Sprint status changes trigger notifications to workspace members
- [x] Notifications include enough context to update the UI without refetching

### AC3: Notifications are scoped correctly

- [x] Users only receive notifications for their workspace
- [x] Task notifications go to assignees and watchers only
- [x] Workspace-wide events reach all workspace members

### AC4: Broadcasting is non-blocking

- [x] API response times are not affected by broadcasting
- [x] Disconnected users do not cause errors
- [x] Rapid updates are debounced to prevent notification flooding
