# E11-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Thread commands work end-to-end against the API

- [ ] `fennec thread create "Fix the login bug" --repo my-app` creates a thread and returns its ID
- [ ] `fennec thread list` displays threads with correct status and timestamps
- [ ] `fennec thread show <id>` displays thread detail with message history
- [ ] All commands fail gracefully with helpful messages when unauthenticated

### AC2: Task and status commands return accurate data

- [ ] `fennec task list` displays tasks with status and priority
- [ ] `fennec status` shows workspace overview with running counts
- [ ] Filtering options (`--status`, `--thread`, `--limit`) work correctly

### AC3: Terminal output is well-formatted

- [ ] Tables are aligned and readable at standard terminal widths (80-120 cols)
- [ ] Status indicators use color to distinguish states
- [ ] Long content is truncated with clear indicators
- [ ] Output degrades gracefully in narrow terminals
