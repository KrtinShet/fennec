# E02-S01: Tasks

## T1: Create `packages/daemon/package.json` with dependencies

- [x] Create `packages/daemon/package.json` with name `@fennec/daemon`
- [x] Add TypeScript, esbuild as dev dependencies
- [x] Add zod for schema validation
- [x] Create `packages/daemon/tsconfig.json` extending root config
- [x] Add to pnpm workspace if not auto-discovered
- [x] Verify `pnpm install` resolves all dependencies

## T2: Create `packages/daemon/src/runtime.ts` -- Unix socket server

- [x] Implement Unix socket server using Node.js `net` module
- [x] Listen on `/tmp/fennec-daemon.sock` (configurable path)
- [x] Handle `ping` command -- respond with `pong` and daemon status
- [x] Handle `kill` command -- gracefully shut down active processes
- [x] Handle `status` command -- return active process count and uptime
- [x] Implement connection cleanup on socket close
- [x] Remove stale socket file on startup

## T3: Create `packages/daemon/src/daemon.ts` -- FennecDaemon class

- [x] Implement `FennecDaemon` class as the main entry point
- [x] Maintain `activeProcesses: Map<string, ChildProcess>` for tracking spawned agents
- [x] Implement `start()` method -- initialize socket server, begin listening
- [x] Implement `stop()` method -- kill active processes, close socket, cleanup
- [x] Implement `spawnAgent(threadId, message, options)` -- create agent process
- [x] Implement `killAgent(threadId)` -- terminate specific agent process
- [x] Read configuration from environment: `FENNEC_API_URL`, `FENNEC_DAEMON_TOKEN`, `FENNEC_THREAD_ID`

## T4: Create `packages/daemon/src/shared.ts` -- message types and schemas

- [x] Define `ClaudeMessage` type with fields: `type`, `content`, `timestamp`, `sessionId`
- [x] Define `ClaudeMessageType` enum: `assistant`, `tool_use`, `tool_result`, `result`, `error`
- [x] Define `DaemonEvent` type: `{ threadId, type, payload, timestamp }`
- [x] Define `DaemonEventType` enum: `agent_output`, `status_change`, `turn_complete`, `error`
- [x] Create Zod schemas for runtime validation of incoming messages
- [x] Export all types for use by API server

## T5: Create `packages/daemon/src/utils.ts` -- buffer and process utilities

- [x] Implement `MessageBuffer` class with append, flush, and size tracking
- [x] Implement `killProcess(pid, signal)` with escalation (SIGTERM -> SIGKILL after timeout)
- [x] Implement `parseJsonLines(buffer)` for parsing newline-delimited JSON from stdout
- [x] Implement `createIdleWatchdog(timeoutMs, callback)` for idle detection
- [x] Implement `sanitizeForLog(message)` to redact sensitive fields before logging

## T6: Create `packages/daemon/src/retry.ts` -- RetryBackoff class

- [x] Implement `RetryBackoff` class with configurable parameters
- [x] Support parameters: `baseDelay`, `maxDelay`, `maxAttempts`, `multiplier`, `jitter`
- [x] Implement `execute(fn)` that retries with exponential backoff + jitter
- [x] Implement `getDelay(attempt)` for delay calculation
- [x] Support abort signal for cancellation
- [x] Log retry attempts with attempt number and delay
