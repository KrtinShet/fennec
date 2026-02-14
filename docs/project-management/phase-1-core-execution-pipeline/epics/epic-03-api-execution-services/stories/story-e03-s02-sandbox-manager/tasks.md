# E03-S02: Tasks

## T1: Create `apps/api/src/services/sandbox-manager.ts`

- [x] Create `SandboxManager` class with singleton pattern
- [x] Initialize with sandbox provider configuration from environment
- [x] Inject database connection for status persistence
- [x] Add structured logging for all lifecycle operations
- [x] Export as service for use by other API routes and services

## T2: Implement getOrCreateSandbox with workspace/thread context

- [x] Implement `getOrCreateSandbox(threadId, workspaceId, options)` method
- [x] Check database for existing sandbox associated with thread
- [x] If sandbox exists and is hibernated: call `resumeById()` from sandbox package
- [x] If sandbox exists and is running: return existing sandbox session
- [x] If no sandbox: create new via `getOrCreateSandbox()` from sandbox package
- [x] Pass repository URL, branch, and environment from thread/workspace context

## T3: Implement sandbox status tracking

- [x] Define status enum: `provisioning`, `booting`, `running`, `paused`, `hibernated`, `stopped`, `error`
- [x] Update status in database on each transition
- [x] Add `statusChangedAt` timestamp for monitoring
- [x] Query sandboxes by status for management operations
- [x] Expose `getSandboxStatus(threadId)` for API consumers

## T4: Implement sandbox hibernation and cleanup on thread completion

- [x] On thread completion (`turn_complete`): hibernate sandbox after idle timeout (5 min)
- [x] On thread error: keep sandbox running for 15 min (debugging), then hibernate
- [x] Implement `cleanupStale()` to find and shut down sandboxes idle > 1 hour
- [x] Schedule cleanup on interval (every 15 minutes)
- [x] Log all hibernation and cleanup actions

## T5: Add sandbox-related columns to thread table

- [x] Add `sandboxId` column (nullable string) to thread table
- [x] Add `sandboxProvider` column (nullable enum) to thread table
- [x] Add `sandboxStatus` column (nullable enum) to thread table
- [x] Add `sessionId` column (nullable string) for Claude session continuity
- [x] Create Drizzle migration for schema changes
- [x] Update thread type definitions in `@fennec/types`
