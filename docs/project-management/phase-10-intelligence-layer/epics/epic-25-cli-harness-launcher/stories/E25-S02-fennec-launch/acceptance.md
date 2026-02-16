# E25-S02 Acceptance Criteria

## Outcome-Based Criteria

### AC1: `fennec launch claude` spawns an interactive Claude Code session

- [ ] Running the command opens a full TTY Claude Code session (user can type and interact)
- [ ] The session includes Fennec workspace context in the system prompt
- [ ] The user can interact with Claude Code normally (file editing, terminal, etc.)

### AC2: Thread context is pre-loaded

- [ ] If `--thread` is provided, the harness has access to thread context (recent messages, project info)
- [ ] If `--project` is provided, a new thread is created and context is loaded
- [ ] A lock is acquired on the thread for the duration of the session

### AC3: Post-session sync happens automatically

- [ ] After the harness exits, new transcript entries are synced to the Fennec API
- [ ] The thread lock is released
- [ ] The session manifest is updated for future resume support

### AC4: Resume support works

- [ ] If a thread has a previous sessionId, `fennec launch claude --thread <id>` passes `--resume <sessionId>`
- [ ] The harness picks up where the previous session left off
