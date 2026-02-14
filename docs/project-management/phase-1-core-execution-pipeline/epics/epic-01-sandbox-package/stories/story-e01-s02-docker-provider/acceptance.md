# E01-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Docker sandbox boots and returns a session

- [ ] `createSandbox({ provider: "docker" })` successfully creates a Docker container
- [ ] Container starts within 30 seconds
- [ ] Returned session object implements `ISandboxSession`
- [ ] Container has Fennec labels for identification

### AC2: Command execution works inside sandbox

- [ ] `session.runCommand("echo hello")` returns `{ exitCode: 0, stdout: "hello\n", stderr: "" }`
- [ ] Commands with non-zero exit codes are captured correctly
- [ ] Command timeout triggers after configured duration

### AC3: File operations work inside sandbox

- [ ] `session.writeTextFile("/workspace/test.txt", "content")` writes successfully
- [ ] `session.readTextFile("/workspace/test.txt")` returns the written content
- [ ] File operations handle missing paths with descriptive errors

### AC4: Container lifecycle is managed

- [ ] `deleteSandbox(id)` stops and removes the container
- [ ] `listSandboxes()` returns only Fennec-managed containers
- [ ] No orphaned containers after tests complete

### AC5: Dockerfile builds successfully

- [ ] `docker build -t fennec-sandbox-base containers/base/` succeeds
- [ ] Image size is under 500MB
- [ ] Container runs as non-root user
- [ ] Git and Node.js are available inside the container
