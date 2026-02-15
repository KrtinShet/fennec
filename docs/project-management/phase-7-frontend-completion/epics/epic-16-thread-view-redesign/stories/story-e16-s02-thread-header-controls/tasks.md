# E16-S02: Tasks

## T1: Redesign thread header with status badge

- [x] Create `status-badge.tsx` component with states: `booting`, `working`, `awaiting_input`, `locked`, `complete`
- [x] Use color-coded badges: orange (booting), blue (working), yellow (awaiting_input), red (locked), green (complete)
- [x] Add pulse animation for active states (booting, working)
- [x] Display status text alongside badge
- [x] Update status in real-time via WebSocket events

## T2: Add action buttons: Stop, Mark Complete, Open Terminal, Open PR, View Diff

- [x] Create `thread-actions.tsx` component with action buttons
- [x] Stop button: sends abort signal to daemon, confirms before stopping
- [x] Mark Complete: transitions thread status to `complete`
- [x] Open Terminal: toggles the right panel terminal visibility
- [x] Open PR: links to GitHub PR if one exists for this thread
- [x] View Diff: opens a diff view of all file changes made in this thread
- [x] Disable irrelevant buttons based on thread status (e.g., Stop disabled when complete)

## T3: Show agent model/provider info

- [x] Display the model name (e.g., "Claude Opus 4", "Claude Sonnet 4") in the header
- [x] Show provider info (e.g., "Anthropic API", "AWS Bedrock")
- [x] Use a subtle secondary text style to avoid visual clutter
- [x] Update model info from thread metadata

## T4: Show lock status indicator

- [x] Display lock icon when thread is locked by a CLI session
- [x] Show who/what locked it (e.g., "Locked by CLI session" or "Locked by you")
- [x] Add tooltip with lock details (session ID, lock time)
- [x] Show unlock option if the current user holds the lock

## T5: Add branch name and commit info display

- [x] Display the git branch name associated with the thread
- [x] Show the latest commit hash (abbreviated) and message
- [x] Link branch name to GitHub branch page
- [x] Link commit hash to GitHub commit page
- [x] Update commit info when new commits are pushed
