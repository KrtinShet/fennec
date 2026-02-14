# E01-S02: Tasks

## T1: Implement DockerProvider class against ISandboxProvider

- [ ] Create `packages/sandbox/src/providers/docker.ts`
- [ ] Implement `DockerProvider` class that implements `ISandboxProvider`
- [ ] Use `dockerode` or `execa` for Docker API interaction
- [ ] Implement `createSandbox()` -- pull image, create and start container
- [ ] Implement `getSandbox()` -- inspect container by ID
- [ ] Implement `deleteSandbox()` -- stop and remove container
- [ ] Implement `listSandboxes()` -- list containers with Fennec label filter
- [ ] Add Fennec-specific labels to containers for identification

## T2: Implement DockerSandboxSession with runCommand, readTextFile, writeTextFile

- [ ] Create `DockerSandboxSession` class implementing `ISandboxSession`
- [ ] Implement `runCommand(command, options)` -- exec into container, capture stdout/stderr/exitCode
- [ ] Implement `readTextFile(path)` -- read file from container filesystem
- [ ] Implement `writeTextFile(path, content)` -- write file to container filesystem
- [ ] Implement `uploadFile(localPath, remotePath)` -- copy file into container
- [ ] Implement `downloadFile(remotePath)` -- copy file out of container
- [ ] Handle command timeouts (default 5 minutes)

## T3: Create Docker container template in `containers/base/Dockerfile`

- [ ] Create `containers/base/Dockerfile` based on `node:20-slim`
- [ ] Install git, curl, and essential build tools
- [ ] Install Claude CLI (or placeholder for installation)
- [ ] Create `/workspace` directory as default working directory
- [ ] Set up non-root user for security
- [ ] Add healthcheck command
- [ ] Keep image size minimal (< 500MB)

## T4: Add docker-compose service for sandbox containers

- [ ] Add `sandbox-base` build target to `docker-compose.yml`
- [ ] Configure sandbox network bridge
- [ ] Set resource limits (CPU, memory) for sandbox containers
- [ ] Add volume mount for local development workspace
- [ ] Document how to build and run sandbox containers locally

## T5: Unit tests for DockerProvider

- [ ] Create `packages/sandbox/src/__tests__/docker-provider.test.ts`
- [ ] Test `createSandbox()` creates a container with correct config
- [ ] Test `runCommand()` returns correct stdout/stderr/exitCode
- [ ] Test `readTextFile()` and `writeTextFile()` round-trip
- [ ] Test `deleteSandbox()` removes container
- [ ] Test error handling for Docker daemon not running
- [ ] Mock Docker API calls for unit test isolation
