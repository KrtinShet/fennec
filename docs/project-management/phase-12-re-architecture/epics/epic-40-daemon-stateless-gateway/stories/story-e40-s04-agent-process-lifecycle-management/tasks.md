# E40-S04 Task Breakdown

## T1. Implement Session Registry

- [ ] Create `apps/gateway/src/lib/process-manager.ts`
- [ ] Define `AgentSession` type: `{ sessionId: string, requestId: string, pid: number, status: 'running' | 'complete' | 'failed', startedAt: Date, lastActivity: Date, callbackUrl: string }`
- [ ] `ProcessManager` class with `sessions: Map<string, AgentSession>` — in-memory, no persistence needed (gateway is stateless between restarts)
- [ ] `get activeSessions(): number` — count of sessions with `status === 'running'`
- [ ] `getSession(sessionId: string): AgentSession | undefined`
- [ ] `hasCapacity(): boolean` — `activeSessions < maxSessions`

## T2. Implement Process Spawning

- [ ] `spawn(request: ExecutionRequest): Promise<string>` — creates a new session, spawns Claude CLI, returns `sessionId`
- [ ] Build Claude CLI argv: `['claude', '--output-format', 'stream-json', '--model', request.model, '--system-prompt', request.systemPrompt]`
- [ ] If `request.resumeSession && request.sessionId` — append `['--resume', request.sessionId]`
- [ ] Set process `cwd` to `/workspace` (or gateway-local temp dir when using exec-based sandbox access)
- [ ] Set process `env`: inherit gateway env + `request.envVars` + `SANDBOX_EXEC_ENDPOINT=<sandboxExecEndpoint>` + `ANTHROPIC_API_KEY`
- [ ] Use `child_process.spawn()` with `stdio: ['pipe', 'pipe', 'pipe']`
- [ ] Write `request.userMessage` to process stdin and close stdin to signal end of input

## T3. Stream stdout and Parse JSON Events

- [ ] Attach `process.stdout` listener — each line is a JSON event from Claude CLI `--output-format stream-json`
- [ ] Parse each line as `StreamJsonEvent` (reuse types from `packages/daemon/src/types.ts` or move to `packages/types`)
- [ ] Map parsed events to `ExecutionResult` events and call `resultDelivery.deliverEvent(session.callbackUrl, ...)` for each
- [ ] Update `session.lastActivity` on each event received
- [ ] Attach `process.stderr` listener — log stderr lines prefixed with `[gateway:${sessionId}]` for debugging

## T4. Handle Process Exit

- [ ] `process.on('close', (code) => ...)` — on exit:
  - If `code === 0`: deliver `{ type: 'turn_complete', requestId, payload: { exitCode: 0 } }`
  - If `code !== 0`: deliver `{ type: 'error', requestId, payload: { exitCode: code, error: 'Agent process exited non-zero' } }`
  - Mark session `status` as `'complete'` or `'failed'` accordingly
  - Remove session from registry after 30s (grace period for late event delivery)
- [ ] Handle `process.on('error', ...)` — process failed to spawn: deliver `{ type: 'error', ... 'AGENT_SPAWN_FAILED' }`, do not add to session registry

## T5. Idle Timeout and Cleanup Scheduler

- [ ] Add `idleTimeoutMs` config (default: 300_000 = 5 min) — sessions with no `lastActivity` update are killed
- [ ] `startCleanupScheduler()` — `setInterval` every 60s that iterates sessions and kills processes exceeding idle timeout
- [ ] `killSession(sessionId: string, reason: string): void` — sends `SIGTERM` to process, waits 5s, sends `SIGKILL`, delivers error event
- [ ] `drainAndShutdown(): Promise<void>` — stops accepting new requests (set `draining = true`), waits for all running sessions to complete or timeout (max 30s), then resolves

## T6. Wire ProcessManager into Execute Route

- [ ] In `apps/gateway/src/app.ts` — instantiate `ProcessManager` as singleton, pass to route handlers via Hono context or direct import
- [ ] In `apps/gateway/src/routes/execute.ts` — call `processManager.hasCapacity()` before accepting, call `processManager.spawn(request)` after accepting
- [ ] Handle `SIGTERM` on gateway process: call `processManager.drainAndShutdown()` then `process.exit(0)`
- [ ] Expose `processManager.activeSessions` and `processManager.maxSessions` in `/health` response

## T7. Unit Tests

- [ ] `apps/gateway/src/__tests__/process-manager.test.ts`
- [ ] Test: `spawn()` registers session and increments `activeSessions`
- [ ] Test: `spawn()` with `resumeSession: true` passes `--resume` flag
- [ ] Test: process exit code 0 delivers `turn_complete` event
- [ ] Test: process exit code non-0 delivers `error` event
- [ ] Test: idle timeout kills process and delivers error event
- [ ] Test: `drainAndShutdown()` waits for running sessions then resolves
- [ ] Use `child_process` mock to avoid spawning real Claude CLI processes

---

Total Estimate: 3 days
