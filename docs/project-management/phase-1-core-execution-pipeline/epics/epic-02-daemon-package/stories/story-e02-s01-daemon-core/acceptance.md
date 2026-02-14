# E02-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon starts and listens on Unix socket

- [x] `new FennecDaemon().start()` creates a Unix socket at the configured path
- [x] Sending `ping` to the socket returns `pong` with status
- [x] Sending `kill` terminates active processes gracefully

### AC2: Active process tracking works

- [x] Spawned processes are tracked in the `activeProcesses` map
- [x] Completed processes are removed from the map
- [x] `status` command returns correct active process count

### AC3: Message types are well-defined

- [x] All `ClaudeMessage` types have Zod schemas for validation
- [x] Invalid messages are rejected with descriptive errors
- [x] Types are importable from `@fennec/daemon`

### AC4: Buffer management handles edge cases

- [x] MessageBuffer correctly accumulates messages
- [x] Flush returns all buffered messages and clears the buffer
- [x] JSON line parsing handles partial lines across chunks

### AC5: Retry backoff behaves correctly

- [x] Delays increase exponentially with jitter
- [x] Max delay is respected
- [x] Max attempts triggers failure after exhaustion
- [x] Abort signal cancels pending retries
