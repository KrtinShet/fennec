# E10-S01: Tasks

## T1: Create sandbox WebSocket channel

- [x] Create `packages/realtime/src/channels/sandbox-channel.ts`
- [x] Define channel namespace: `sandbox:<sandboxId>:<provider>`
- [x] Implement channel authentication (verify user has access to sandbox)
- [x] Handle channel join/leave events
- [x] Export from `packages/realtime/src/index.ts`

## T2: Implement PTY creation via sandbox provider SDK

- [ ] Create PTY instance using sandbox provider SDK (E2B: `sandbox.pty.create()`)
- [ ] Configure PTY with default shell (bash/zsh)
- [ ] Set initial terminal size (cols: 80, rows: 24)
- [ ] Handle PTY creation failures (sandbox not running, provider error)
- [ ] Support multiple concurrent PTY sessions per sandbox

## T3: Implement bidirectional PTY I/O proxy

- [ ] Forward browser input (keystrokes) from WebSocket to sandbox PTY
- [ ] Forward PTY output (terminal data) from sandbox to WebSocket
- [ ] Handle binary data correctly (escape sequences, colors)
- [ ] Buffer output for efficiency (batch small writes)
- [ ] Handle connection drops and reconnection

## T4: Implement event handlers

- [ ] `sandbox-pty-connect`: create PTY and start I/O proxy
- [x] `sandbox-pty-input`: forward user input to PTY stdin
- [x] `sandbox-pty-resize`: update PTY dimensions (cols, rows)
- [x] `sandbox-pty-disconnect`: close PTY and clean up resources
- [x] Validate event payloads before processing

## T5: Implement sandbox keepalive on terminal activity

- [x] Track last activity timestamp per sandbox connection
- [x] On terminal input: update activity timestamp
- [x] Periodically extend sandbox timeout while terminal is active
- [ ] Call sandbox provider's keepalive/extend API
- [ ] Log keepalive extensions for monitoring

## T6: Implement idle cleanup

- [x] Set 5-minute idle timer per PTY connection
- [x] On idle timeout: send warning to browser, then disconnect
- [x] Clean up PTY resources on disconnect
- [x] Broadcast `sandbox-pty-disconnected` event to client
- [x] Reset idle timer on any activity
