# E03-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: API can create sandboxes for threads

- [ ] `getOrCreateSandbox(threadId)` provisions a new sandbox
- [ ] Sandbox ID is stored on the thread record in the database
- [ ] Sandbox status transitions are tracked in the database

### AC2: Existing sandboxes are reused

- [ ] Subsequent calls for the same thread return the existing sandbox
- [ ] Hibernated sandboxes are resumed rather than recreated
- [ ] Running sandboxes return immediately without reprovisioning

### AC3: Status tracking is accurate

- [ ] `getSandboxStatus(threadId)` reflects the current sandbox state
- [ ] Status transitions are timestamped
- [ ] Invalid transitions are prevented

### AC4: Cleanup prevents resource waste

- [ ] Completed threads hibernate their sandbox after 5 minutes
- [ ] Stale sandboxes (idle > 1 hour) are shut down automatically
- [ ] Cleanup runs on schedule without blocking request handling

### AC5: Database schema is correct

- [ ] Migration adds sandbox columns to thread table
- [ ] Columns are nullable (threads can exist without sandboxes)
- [ ] Types align between database schema and TypeScript types
