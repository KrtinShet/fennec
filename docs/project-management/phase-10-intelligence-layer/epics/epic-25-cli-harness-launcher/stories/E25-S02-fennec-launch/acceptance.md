# E25-S02 Acceptance Criteria

## Outcome-Based Criteria

### AC1: `fennec launch claude` spawns an interactive Claude Code session

- [x] Running the command opens a full TTY Claude Code session (user can type and interact)
- [x] The session includes Fennec workspace context in the system prompt
- [x] The user can interact with Claude Code normally (file editing, terminal, etc.)

### AC2: Thread context is pre-loaded

- [x] If `--thread` is provided, the harness has access to thread context (recent messages, project info)
- [x] If `--project` is provided, a new thread is created and context is loaded
- [x] A lock is acquired on the thread for the duration of the session

### AC3: Post-session sync happens automatically

- [x] After the harness exits, new transcript entries are synced to the Fennec API
- [x] The thread lock is released
- [x] The session manifest is updated for future resume support

### AC4: Resume support works

- [x] If a thread has a previous sessionId, `fennec launch claude --thread <id>` passes `--resume <sessionId>`
- [x] The harness picks up where the previous session left off
