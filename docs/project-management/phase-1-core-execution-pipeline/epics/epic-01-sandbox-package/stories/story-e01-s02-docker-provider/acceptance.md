# E01-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Docker sandbox boots and returns a session

- [x] `createSandbox({ provider: "docker" })` successfully creates a Docker container
- [x] Container starts within 30 seconds
- [x] Returned session object implements `ISandboxSession`
- [x] Container has Fennec labels for identification

### AC2: Command execution works inside sandbox

- [x] `session.runCommand("echo hello")` returns `{ exitCode: 0, stdout: "hello\n", stderr: "" }`
- [x] Commands with non-zero exit codes are captured correctly
- [x] Command timeout triggers after configured duration

### AC3: File operations work inside sandbox

- [x] `session.writeTextFile("/workspace/test.txt", "content")` writes successfully
- [x] `session.readTextFile("/workspace/test.txt")` returns the written content
- [x] File operations handle missing paths with descriptive errors

### AC4: Container lifecycle is managed

- [x] `deleteSandbox(id)` stops and removes the container
- [x] `listSandboxes()` returns only Fennec-managed containers
- [x] No orphaned containers after tests complete

### AC5: Dockerfile builds successfully

- [x] `docker build -t fennec-sandbox-base containers/base/` succeeds
- [x] Image size is under 500MB
- [x] Container runs as non-root user
- [x] Git and Node.js are available inside the container
