# E01-S02: Tasks

## T1: Implement DockerProvider class against ISandboxProvider

- [x] Create `packages/sandbox/src/providers/docker.ts`
- [x] Implement `DockerProvider` class that implements `ISandboxProvider`
- [x] Use `dockerode` or `execa` for Docker API interaction
- [x] Implement `createSandbox()` -- pull image, create and start container
- [x] Implement `getSandbox()` -- inspect container by ID
- [x] Implement `deleteSandbox()` -- stop and remove container
- [ ] Implement `listSandboxes()` -- list containers with Fennec label filter
- [x] Add Fennec-specific labels to containers for identification

## T2: Implement DockerSandboxSession with runCommand, readTextFile, writeTextFile

- [x] Create `DockerSandboxSession` class implementing `ISandboxSession`
- [x] Implement `runCommand(command, options)` -- exec into container, capture stdout/stderr/exitCode
- [x] Implement `readTextFile(path)` -- read file from container filesystem
- [x] Implement `writeTextFile(path, content)` -- write file to container filesystem
- [x] Implement `uploadFile(localPath, remotePath)` -- copy file into container
- [x] Implement `downloadFile(remotePath)` -- copy file out of container
- [x] Handle command timeouts (default 5 minutes)

## T3: Create Docker container template in `containers/base/Dockerfile`

- [x] Create `containers/base/Dockerfile` based on `node:20-slim`
- [x] Install git, curl, and essential build tools
- [ ] Install Claude CLI (or placeholder for installation)
- [x] Create `/workspace` directory as default working directory
- [x] Set up non-root user for security
- [ ] Add healthcheck command
- [x] Keep image size minimal (< 500MB)

## T4: Add docker-compose service for sandbox containers

- [x] Add `sandbox-base` build target to `docker-compose.yml`
- [ ] Configure sandbox network bridge
- [ ] Set resource limits (CPU, memory) for sandbox containers
- [x] Add volume mount for local development workspace
- [ ] Document how to build and run sandbox containers locally

## T5: Unit tests for DockerProvider

- [x] Create `packages/sandbox/src/__tests__/docker-provider.test.ts`
- [x] Test `createSandbox()` creates a container with correct config
- [x] Test `runCommand()` returns correct stdout/stderr/exitCode
- [x] Test `readTextFile()` and `writeTextFile()` round-trip
- [x] Test `deleteSandbox()` removes container
- [x] Test error handling for Docker daemon not running
- [x] Mock Docker API calls for unit test isolation
