# E16-S02: Tasks

## T1: Redesign thread header with status badge

- [ ] Create `status-badge.tsx` component with states: `booting`, `working`, `awaiting_input`, `locked`, `complete`
- [ ] Use color-coded badges: orange (booting), blue (working), yellow (awaiting_input), red (locked), green (complete)
- [ ] Add pulse animation for active states (booting, working)
- [ ] Display status text alongside badge
- [ ] Update status in real-time via WebSocket events

## T2: Add action buttons: Stop, Mark Complete, Open Terminal, Open PR, View Diff

- [ ] Create `thread-actions.tsx` component with action buttons
- [ ] Stop button: sends abort signal to daemon, confirms before stopping
- [ ] Mark Complete: transitions thread status to `complete`
- [ ] Open Terminal: toggles the right panel terminal visibility
- [ ] Open PR: links to GitHub PR if one exists for this thread
- [ ] View Diff: opens a diff view of all file changes made in this thread
- [ ] Disable irrelevant buttons based on thread status (e.g., Stop disabled when complete)

## T3: Show agent model/provider info

- [ ] Display the model name (e.g., "Claude Opus 4", "Claude Sonnet 4") in the header
- [ ] Show provider info (e.g., "Anthropic API", "AWS Bedrock")
- [ ] Use a subtle secondary text style to avoid visual clutter
- [ ] Update model info from thread metadata

## T4: Show lock status indicator

- [ ] Display lock icon when thread is locked by a CLI session
- [ ] Show who/what locked it (e.g., "Locked by CLI session" or "Locked by you")
- [ ] Add tooltip with lock details (session ID, lock time)
- [ ] Show unlock option if the current user holds the lock

## T5: Add branch name and commit info display

- [ ] Display the git branch name associated with the thread
- [ ] Show the latest commit hash (abbreviated) and message
- [ ] Link branch name to GitHub branch page
- [ ] Link commit hash to GitHub commit page
- [ ] Update commit info when new commits are pushed
