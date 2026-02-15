# E11-S02: Tasks

## T1: Implement `fennec thread create "<message>" --repo <repo>`

- [x] Create `apps/cli/src/commands/thread.ts` with Commander subcommands
- [x] Accept message as positional argument, `--repo` as option
- [x] POST to `/api/threads` with message content and repository reference
- [x] Display created thread ID and status
- [x] Auto-detect repo from current git directory if `--repo` is not provided
- [x] Handle errors (auth failure, invalid repo, API errors)

## T2: Implement `fennec thread list`

- [x] GET `/api/threads` for the active workspace
- [x] Display threads in a table: ID (short), title, status, updated time
- [x] Add `--status` filter option (e.g., `--status working`)
- [x] Add `--limit` option with default of 20
- [x] Sort by most recently updated

## T3: Implement `fennec thread show <id>`

- [x] GET `/api/threads/:id` for thread detail
- [x] GET `/api/threads/:id/messages` for message history
- [x] Display thread metadata: title, status, created, updated, repo, branch
- [x] Display messages with role indicators (user, assistant, system)
- [x] Truncate long messages with `--full` flag to show complete content
- [x] Handle thread not found error

## T4: Implement `fennec task list`

- [x] GET `/api/tasks` for the active workspace
- [x] Display tasks in a table: ID (short), title, status, priority, thread
- [x] Add `--status` filter option
- [x] Add `--thread` filter to show tasks for a specific thread
- [x] Sort by priority then updated time

## T5: Implement `fennec status`

- [x] GET `/api/dashboard` or compose from multiple endpoints
- [x] Display workspace overview: active threads count, running tasks, total costs
- [x] Show list of currently running/working threads
- [x] Show recent activity summary
- [x] Handle empty workspace state gracefully

## T6: Add Ink components for formatted terminal output

- [x] Create `apps/cli/src/components/table.tsx` -- reusable table renderer with column alignment
- [x] Create `apps/cli/src/components/status-indicator.tsx` -- colored status badges (working=yellow, complete=green, failed=red)
- [x] Create `apps/cli/src/components/streaming.tsx` -- streaming text output with spinner
- [x] Create `apps/cli/src/components/error.tsx` -- formatted error display
- [x] Ensure all components handle terminal width gracefully (truncation, wrapping)
