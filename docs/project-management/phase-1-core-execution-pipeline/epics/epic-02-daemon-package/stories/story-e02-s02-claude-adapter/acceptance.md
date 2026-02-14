# E02-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon spawns Claude CLI successfully

- [x] `buildClaudeCommand()` produces a valid CLI command with correct flags
- [x] Process spawns via `bash -lc` with proper environment
- [x] Process PID is tracked in activeProcesses

### AC2: Streaming output is captured and parsed

- [x] `stream-json` output is parsed into `ClaudeMessage` objects
- [x] `assistant`, `tool_use`, `tool_result`, and `result` messages are all handled
- [x] Malformed JSON lines do not crash the daemon

### AC3: Session ID is captured

- [x] Session ID is extracted from the agent's system output
- [x] Session ID is reported to the API for session continuity
- [x] Missing session ID is handled gracefully

### AC4: Idle watchdog prevents runaway processes

- [x] Agent idle for 15 minutes triggers SIGTERM
- [x] Agent that ignores SIGTERM receives SIGKILL after 10 seconds
- [x] Timeout is reported as an error event

### AC5: Process cleanup is reliable

- [x] Normal completion removes process from tracking
- [x] Crash removes process from tracking and reports error
- [x] No zombie processes remain after daemon shutdown
