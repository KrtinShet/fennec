# E02-S02: Tasks

## T1: Create `packages/daemon/src/claude.ts` -- buildClaudeCommand

- [x] Implement `buildClaudeCommand(options)` that constructs the full CLI command
- [x] Include `--output-format stream-json` flag for structured output
- [x] Include `--resume <sessionId>` when continuing an existing session
- [x] Include `--print` flag for non-interactive mode
- [x] Include `--max-turns` configuration
- [x] Include `--model` flag when specified
- [x] Support `--dangerously-skip-permissions` for sandbox context
- [x] Return command as string array for spawn

## T2: Implement session_id capture from agent stream-json output

- [x] Parse `{"type":"system","subtype":"session_id","session_id":"..."}` from stream
- [x] Store captured session_id on the daemon process record
- [x] Report session_id back to API via daemon events
- [x] Handle case where session_id is not emitted (error scenario)

## T3: Implement process spawning via bash -lc with environment setup

- [x] Spawn agent using `bash -lc "<command>"` for proper shell environment
- [x] Pass environment variables: `ANTHROPIC_API_KEY`, workspace context
- [x] Set working directory to the cloned repository path
- [x] Capture process PID and register in activeProcesses map
- [x] Handle spawn failures with descriptive errors
- [x] Set up stdout/stderr pipes for output capture

## T4: Implement stdout JSON line parsing into ClaudeMessage format

- [x] Read stdout as stream of newline-delimited JSON
- [x] Parse each line into structured `ClaudeMessage` objects
- [x] Handle message types: `assistant` (text), `tool_use`, `tool_result`, `result`, `error`
- [x] Handle malformed JSON lines gracefully (log and skip)
- [x] Emit parsed messages to the message buffer
- [x] Capture `result` type as turn completion signal

## T5: Implement idle watchdog and SIGKILL cleanup

- [x] Start idle watchdog timer (15 minutes default) on process spawn
- [x] Reset watchdog timer on each stdout message received
- [x] On timeout: send SIGTERM, wait 10s, send SIGKILL if still alive
- [x] Clean up process from activeProcesses map on exit
- [x] Report timeout as error event to the API
- [x] Handle process crash (unexpected exit code) as error event
