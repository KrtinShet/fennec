# E16-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Thread header shows all relevant status info and actions

- [ ] Status badge displays the correct state with appropriate color and animation
- [ ] All action buttons are present and functional
- [ ] Agent model/provider info is visible
- [ ] Lock status indicator shows when thread is locked
- [ ] Branch name and commit info display correctly

### AC2: Action buttons work correctly

- [ ] Stop button sends abort signal and thread transitions to appropriate state
- [ ] Mark Complete transitions thread to complete status
- [ ] Open Terminal toggles the terminal panel
- [ ] Open PR navigates to the correct GitHub PR page
- [ ] View Diff opens a diff view of file changes
- [ ] Buttons are disabled when not applicable to the current thread state

### AC3: Status updates in real-time

- [ ] Status badge updates without page reload when thread state changes
- [ ] Commit info updates when new commits are pushed
- [ ] Lock status updates when a lock is acquired or released

### AC4: Visual design is clean and informative

- [ ] Header does not feel cluttered despite showing multiple pieces of info
- [ ] Responsive layout adjusts gracefully at smaller widths
- [ ] Dark theme styling is consistent with the rest of the application
