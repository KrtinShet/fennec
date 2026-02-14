# E04-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users receive thread status notifications

- [ ] Browser connected to `user:<id>` channel receives thread status updates
- [ ] Updates include thread title, old status, and new status
- [ ] Only threads relevant to the user are included

### AC2: Task and sprint updates are broadcast

- [ ] Task assignments and status changes trigger user notifications
- [ ] Sprint status changes trigger notifications to workspace members
- [ ] Notifications include enough context to update the UI without refetching

### AC3: Notifications are scoped correctly

- [ ] Users only receive notifications for their workspace
- [ ] Task notifications go to assignees and watchers only
- [ ] Workspace-wide events reach all workspace members

### AC4: Broadcasting is non-blocking

- [ ] API response times are not affected by broadcasting
- [ ] Disconnected users do not cause errors
- [ ] Rapid updates are debounced to prevent notification flooding
