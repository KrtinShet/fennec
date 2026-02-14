# E02-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon starts and listens on Unix socket

- [ ] `new FennecDaemon().start()` creates a Unix socket at the configured path
- [ ] Sending `ping` to the socket returns `pong` with status
- [ ] Sending `kill` terminates active processes gracefully

### AC2: Active process tracking works

- [ ] Spawned processes are tracked in the `activeProcesses` map
- [ ] Completed processes are removed from the map
- [ ] `status` command returns correct active process count

### AC3: Message types are well-defined

- [ ] All `ClaudeMessage` types have Zod schemas for validation
- [ ] Invalid messages are rejected with descriptive errors
- [ ] Types are importable from `@fennec/daemon`

### AC4: Buffer management handles edge cases

- [ ] MessageBuffer correctly accumulates messages
- [ ] Flush returns all buffered messages and clears the buffer
- [ ] JSON line parsing handles partial lines across chunks

### AC5: Retry backoff behaves correctly

- [ ] Delays increase exponentially with jitter
- [ ] Max delay is respected
- [ ] Max attempts triggers failure after exhaustion
- [ ] Abort signal cancels pending retries
