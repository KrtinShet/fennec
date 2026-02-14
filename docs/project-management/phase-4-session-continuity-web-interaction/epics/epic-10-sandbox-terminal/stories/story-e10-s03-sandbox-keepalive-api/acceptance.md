# E10-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Sandbox stays alive while terminal is active

- [ ] Keepalive endpoint extends sandbox timeout successfully
- [ ] Terminal activity triggers keepalive calls (debounced at 1 minute)
- [ ] Sandbox does not expire while user is actively using the terminal
- [ ] Keepalive stops when terminal disconnects

### AC2: Environment is loaded correctly

- [ ] GET /api/sandbox/:id/env returns sandbox environment variables
- [ ] Sensitive variables (secrets, tokens) are filtered out
- [ ] Response is properly authenticated (unauthorized requests fail)

### AC3: Keepalive handles edge cases

- [ ] Expired sandbox returns appropriate error (not server crash)
- [ ] Sandbox not found returns 404
- [ ] Provider errors are handled gracefully
- [ ] Debounce prevents excessive keepalive calls
