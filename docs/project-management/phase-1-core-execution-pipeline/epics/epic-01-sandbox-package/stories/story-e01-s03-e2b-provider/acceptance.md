# E01-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: E2B provider creates cloud VMs

- [x] `createSandbox({ provider: "e2b" })` provisions a cloud VM via E2B
- [x] Sandbox boots within 10 seconds
- [x] Returned session implements `ISandboxSession`

### AC2: Command and file operations work in E2B sandbox

- [x] `session.runCommand("echo hello")` returns correct output
- [x] `session.writeTextFile()` and `session.readTextFile()` round-trip correctly
- [x] Errors from the VM are captured with meaningful messages

### AC3: Hibernate and resume works

- [x] `hibernateById(id)` pauses the sandbox without data loss
- [x] `resumeById(id)` resumes a hibernated sandbox with state preserved
- [x] Files written before hibernation are present after resume

### AC4: Sandbox lifecycle is managed

- [x] `extendLife(id, duration)` extends the sandbox timeout
- [x] `deleteSandbox(id)` shuts down the VM
- [x] Expired sandbox access returns a descriptive error

### AC5: Integration test passes with real E2B API

- [x] Integration test suite passes with valid `E2B_API_KEY`
- [x] Tests are skipped gracefully when API key is absent
- [x] No orphaned sandboxes remain after test run
