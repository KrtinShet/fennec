# E10-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Browser can connect to sandbox PTY via WebSocket

- [ ] WebSocket connection to `sandbox:<id>:<provider>` channel succeeds
- [ ] PTY is created in the sandbox on connection
- [ ] Authentication prevents unauthorized access to sandboxes

### AC2: Terminal I/O streams bidirectionally

- [ ] Keystrokes from browser appear in sandbox shell
- [ ] Shell output (including colors, escape sequences) appears in browser
- [ ] No data loss or corruption in either direction
- [ ] Latency is acceptable for interactive use

### AC3: Terminal resize works

- [ ] Resizing browser terminal sends resize event
- [ ] Sandbox PTY dimensions update correctly
- [ ] Terminal content reflows properly after resize

### AC4: Idle cleanup works

- [ ] 5 minutes of inactivity triggers disconnect warning
- [ ] PTY resources are cleaned up on disconnect
- [ ] Activity resets the idle timer
- [ ] Keepalive extends sandbox timeout while terminal is active
