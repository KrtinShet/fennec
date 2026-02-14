# E02-S02: Tasks

## T1: Create `packages/daemon/src/claude.ts` -- buildClaudeCommand

- [ ] Implement `buildClaudeCommand(options)` that constructs the full CLI command
- [ ] Include `--output-format stream-json` flag for structured output
- [ ] Include `--resume <sessionId>` when continuing an existing session
- [ ] Include `--print` flag for non-interactive mode
- [ ] Include `--max-turns` configuration
- [ ] Include `--model` flag when specified
- [ ] Support `--dangerously-skip-permissions` for sandbox context
- [ ] Return command as string array for spawn

## T2: Implement session_id capture from agent stream-json output

- [ ] Parse `{"type":"system","subtype":"session_id","session_id":"..."}` from stream
- [ ] Store captured session_id on the daemon process record
- [ ] Report session_id back to API via daemon events
- [ ] Handle case where session_id is not emitted (error scenario)

## T3: Implement process spawning via bash -lc with environment setup

- [ ] Spawn agent using `bash -lc "<command>"` for proper shell environment
- [ ] Pass environment variables: `ANTHROPIC_API_KEY`, workspace context
- [ ] Set working directory to the cloned repository path
- [ ] Capture process PID and register in activeProcesses map
- [ ] Handle spawn failures with descriptive errors
- [ ] Set up stdout/stderr pipes for output capture

## T4: Implement stdout JSON line parsing into ClaudeMessage format

- [ ] Read stdout as stream of newline-delimited JSON
- [ ] Parse each line into structured `ClaudeMessage` objects
- [ ] Handle message types: `assistant` (text), `tool_use`, `tool_result`, `result`, `error`
- [ ] Handle malformed JSON lines gracefully (log and skip)
- [ ] Emit parsed messages to the message buffer
- [ ] Capture `result` type as turn completion signal

## T5: Implement idle watchdog and SIGKILL cleanup

- [ ] Start idle watchdog timer (15 minutes default) on process spawn
- [ ] Reset watchdog timer on each stdout message received
- [ ] On timeout: send SIGTERM, wait 10s, send SIGKILL if still alive
- [ ] Clean up process from activeProcesses map on exit
- [ ] Report timeout as error event to the API
- [ ] Handle process crash (unexpected exit code) as error event
