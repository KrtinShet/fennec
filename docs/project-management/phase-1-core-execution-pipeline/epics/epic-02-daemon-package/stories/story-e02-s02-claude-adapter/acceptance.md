# E02-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon spawns Claude CLI successfully

- [ ] `buildClaudeCommand()` produces a valid CLI command with correct flags
- [ ] Process spawns via `bash -lc` with proper environment
- [ ] Process PID is tracked in activeProcesses

### AC2: Streaming output is captured and parsed

- [ ] `stream-json` output is parsed into `ClaudeMessage` objects
- [ ] `assistant`, `tool_use`, `tool_result`, and `result` messages are all handled
- [ ] Malformed JSON lines do not crash the daemon

### AC3: Session ID is captured

- [ ] Session ID is extracted from the agent's system output
- [ ] Session ID is reported to the API for session continuity
- [ ] Missing session ID is handled gracefully

### AC4: Idle watchdog prevents runaway processes

- [ ] Agent idle for 15 minutes triggers SIGTERM
- [ ] Agent that ignores SIGTERM receives SIGKILL after 10 seconds
- [ ] Timeout is reported as an error event

### AC5: Process cleanup is reliable

- [ ] Normal completion removes process from tracking
- [ ] Crash removes process from tracking and reports error
- [ ] No zombie processes remain after daemon shutdown
