# E01-S02: Docker Provider (Local Dev)

## Description

Implement the Docker sandbox provider for local development. This provider creates Docker containers using the base Fennec image, supports command execution, file I/O, and container lifecycle management. This is the primary provider used during development and testing.

## Sprint

SPR-01 (Week 1 Day 2-3)

## Dependencies

- E01-S01 (interfaces must be defined)

## Deliverables

- `packages/sandbox/src/providers/docker.ts` -- DockerProvider and DockerSandboxSession classes
- `containers/base/Dockerfile` -- Base container image for sandboxed execution
- Docker Compose service configuration for sandbox containers
- Unit tests for DockerProvider

## Files Modified/Created

- `packages/sandbox/src/providers/docker.ts`
- `containers/base/Dockerfile`
- `docker-compose.yml` (modified)
- `packages/sandbox/src/__tests__/docker-provider.test.ts`
