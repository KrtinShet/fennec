# E11-S02: Tasks

## T1: Implement `fennec thread create "<message>" --repo <repo>`

- [ ] Create `apps/cli/src/commands/thread.ts` with Commander subcommands
- [ ] Accept message as positional argument, `--repo` as option
- [ ] POST to `/api/threads` with message content and repository reference
- [ ] Display created thread ID and status
- [ ] Auto-detect repo from current git directory if `--repo` is not provided
- [ ] Handle errors (auth failure, invalid repo, API errors)

## T2: Implement `fennec thread list`

- [ ] GET `/api/threads` for the active workspace
- [ ] Display threads in a table: ID (short), title, status, updated time
- [ ] Add `--status` filter option (e.g., `--status working`)
- [ ] Add `--limit` option with default of 20
- [ ] Sort by most recently updated

## T3: Implement `fennec thread show <id>`

- [ ] GET `/api/threads/:id` for thread detail
- [ ] GET `/api/threads/:id/messages` for message history
- [ ] Display thread metadata: title, status, created, updated, repo, branch
- [ ] Display messages with role indicators (user, assistant, system)
- [ ] Truncate long messages with `--full` flag to show complete content
- [ ] Handle thread not found error

## T4: Implement `fennec task list`

- [ ] GET `/api/tasks` for the active workspace
- [ ] Display tasks in a table: ID (short), title, status, priority, thread
- [ ] Add `--status` filter option
- [ ] Add `--thread` filter to show tasks for a specific thread
- [ ] Sort by priority then updated time

## T5: Implement `fennec status`

- [ ] GET `/api/dashboard` or compose from multiple endpoints
- [ ] Display workspace overview: active threads count, running tasks, total costs
- [ ] Show list of currently running/working threads
- [ ] Show recent activity summary
- [ ] Handle empty workspace state gracefully

## T6: Add Ink components for formatted terminal output

- [ ] Create `apps/cli/src/components/table.tsx` -- reusable table renderer with column alignment
- [ ] Create `apps/cli/src/components/status-indicator.tsx` -- colored status badges (working=yellow, complete=green, failed=red)
- [ ] Create `apps/cli/src/components/streaming.tsx` -- streaming text output with spinner
- [ ] Create `apps/cli/src/components/error.tsx` -- formatted error display
- [ ] Ensure all components handle terminal width gracefully (truncation, wrapping)
