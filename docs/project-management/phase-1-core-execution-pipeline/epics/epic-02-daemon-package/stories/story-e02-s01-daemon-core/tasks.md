# E02-S01: Tasks

## T1: Create `packages/daemon/package.json` with dependencies

- [ ] Create `packages/daemon/package.json` with name `@fennec/daemon`
- [ ] Add TypeScript, esbuild as dev dependencies
- [ ] Add zod for schema validation
- [ ] Create `packages/daemon/tsconfig.json` extending root config
- [ ] Add to pnpm workspace if not auto-discovered
- [ ] Verify `pnpm install` resolves all dependencies

## T2: Create `packages/daemon/src/runtime.ts` -- Unix socket server

- [ ] Implement Unix socket server using Node.js `net` module
- [ ] Listen on `/tmp/fennec-daemon.sock` (configurable path)
- [ ] Handle `ping` command -- respond with `pong` and daemon status
- [ ] Handle `kill` command -- gracefully shut down active processes
- [ ] Handle `status` command -- return active process count and uptime
- [ ] Implement connection cleanup on socket close
- [ ] Remove stale socket file on startup

## T3: Create `packages/daemon/src/daemon.ts` -- FennecDaemon class

- [ ] Implement `FennecDaemon` class as the main entry point
- [ ] Maintain `activeProcesses: Map<string, ChildProcess>` for tracking spawned agents
- [ ] Implement `start()` method -- initialize socket server, begin listening
- [ ] Implement `stop()` method -- kill active processes, close socket, cleanup
- [ ] Implement `spawnAgent(threadId, message, options)` -- create agent process
- [ ] Implement `killAgent(threadId)` -- terminate specific agent process
- [ ] Read configuration from environment: `FENNEC_API_URL`, `FENNEC_DAEMON_TOKEN`, `FENNEC_THREAD_ID`

## T4: Create `packages/daemon/src/shared.ts` -- message types and schemas

- [ ] Define `ClaudeMessage` type with fields: `type`, `content`, `timestamp`, `sessionId`
- [ ] Define `ClaudeMessageType` enum: `assistant`, `tool_use`, `tool_result`, `result`, `error`
- [ ] Define `DaemonEvent` type: `{ threadId, type, payload, timestamp }`
- [ ] Define `DaemonEventType` enum: `agent_output`, `status_change`, `turn_complete`, `error`
- [ ] Create Zod schemas for runtime validation of incoming messages
- [ ] Export all types for use by API server

## T5: Create `packages/daemon/src/utils.ts` -- buffer and process utilities

- [ ] Implement `MessageBuffer` class with append, flush, and size tracking
- [ ] Implement `killProcess(pid, signal)` with escalation (SIGTERM -> SIGKILL after timeout)
- [ ] Implement `parseJsonLines(buffer)` for parsing newline-delimited JSON from stdout
- [ ] Implement `createIdleWatchdog(timeoutMs, callback)` for idle detection
- [ ] Implement `sanitizeForLog(message)` to redact sensitive fields before logging

## T6: Create `packages/daemon/src/retry.ts` -- RetryBackoff class

- [ ] Implement `RetryBackoff` class with configurable parameters
- [ ] Support parameters: `baseDelay`, `maxDelay`, `maxAttempts`, `multiplier`, `jitter`
- [ ] Implement `execute(fn)` that retries with exponential backoff + jitter
- [ ] Implement `getDelay(attempt)` for delay calculation
- [ ] Support abort signal for cancellation
- [ ] Log retry attempts with attempt number and delay
