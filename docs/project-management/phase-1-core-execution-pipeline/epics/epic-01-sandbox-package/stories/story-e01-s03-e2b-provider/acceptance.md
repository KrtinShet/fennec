# E01-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: E2B provider creates cloud VMs

- [ ] `createSandbox({ provider: "e2b" })` provisions a cloud VM via E2B
- [ ] Sandbox boots within 10 seconds
- [ ] Returned session implements `ISandboxSession`

### AC2: Command and file operations work in E2B sandbox

- [ ] `session.runCommand("echo hello")` returns correct output
- [ ] `session.writeTextFile()` and `session.readTextFile()` round-trip correctly
- [ ] Errors from the VM are captured with meaningful messages

### AC3: Hibernate and resume works

- [ ] `hibernateById(id)` pauses the sandbox without data loss
- [ ] `resumeById(id)` resumes a hibernated sandbox with state preserved
- [ ] Files written before hibernation are present after resume

### AC4: Sandbox lifecycle is managed

- [ ] `extendLife(id, duration)` extends the sandbox timeout
- [ ] `deleteSandbox(id)` shuts down the VM
- [ ] Expired sandbox access returns a descriptive error

### AC5: Integration test passes with real E2B API

- [ ] Integration test suite passes with valid `E2B_API_KEY`
- [ ] Tests are skipped gracefully when API key is absent
- [ ] No orphaned sandboxes remain after test run
