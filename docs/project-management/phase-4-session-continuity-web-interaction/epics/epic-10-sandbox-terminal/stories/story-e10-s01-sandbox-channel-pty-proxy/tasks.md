# E10-S01: Tasks

## T1: Create sandbox WebSocket channel

- [ ] Create `packages/realtime/src/channels/sandbox-channel.ts`
- [ ] Define channel namespace: `sandbox:<sandboxId>:<provider>`
- [ ] Implement channel authentication (verify user has access to sandbox)
- [ ] Handle channel join/leave events
- [ ] Export from `packages/realtime/src/index.ts`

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
- [ ] `sandbox-pty-input`: forward user input to PTY stdin
- [ ] `sandbox-pty-resize`: update PTY dimensions (cols, rows)
- [ ] `sandbox-pty-disconnect`: close PTY and clean up resources
- [ ] Validate event payloads before processing

## T5: Implement sandbox keepalive on terminal activity

- [ ] Track last activity timestamp per sandbox connection
- [ ] On terminal input: update activity timestamp
- [ ] Periodically extend sandbox timeout while terminal is active
- [ ] Call sandbox provider's keepalive/extend API
- [ ] Log keepalive extensions for monitoring

## T6: Implement idle cleanup

- [ ] Set 5-minute idle timer per PTY connection
- [ ] On idle timeout: send warning to browser, then disconnect
- [ ] Clean up PTY resources on disconnect
- [ ] Broadcast `sandbox-pty-disconnected` event to client
- [ ] Reset idle timer on any activity
