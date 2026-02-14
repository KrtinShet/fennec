# E03-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: API can create sandboxes for threads

- [x] `getOrCreateSandbox(threadId)` provisions a new sandbox
- [x] Sandbox ID is stored on the thread record in the database
- [x] Sandbox status transitions are tracked in the database

### AC2: Existing sandboxes are reused

- [x] Subsequent calls for the same thread return the existing sandbox
- [x] Hibernated sandboxes are resumed rather than recreated
- [x] Running sandboxes return immediately without reprovisioning

### AC3: Status tracking is accurate

- [x] `getSandboxStatus(threadId)` reflects the current sandbox state
- [x] Status transitions are timestamped
- [x] Invalid transitions are prevented

### AC4: Cleanup prevents resource waste

- [x] Completed threads hibernate their sandbox after 5 minutes
- [x] Stale sandboxes (idle > 1 hour) are shut down automatically
- [x] Cleanup runs on schedule without blocking request handling

### AC5: Database schema is correct

- [x] Migration adds sandbox columns to thread table
- [x] Columns are nullable (threads can exist without sandboxes)
- [x] Types align between database schema and TypeScript types
