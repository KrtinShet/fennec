# E03-S02: Tasks

## T1: Create `apps/api/src/services/sandbox-manager.ts`

- [ ] Create `SandboxManager` class with singleton pattern
- [ ] Initialize with sandbox provider configuration from environment
- [ ] Inject database connection for status persistence
- [ ] Add structured logging for all lifecycle operations
- [ ] Export as service for use by other API routes and services

## T2: Implement getOrCreateSandbox with workspace/thread context

- [ ] Implement `getOrCreateSandbox(threadId, workspaceId, options)` method
- [ ] Check database for existing sandbox associated with thread
- [ ] If sandbox exists and is hibernated: call `resumeById()` from sandbox package
- [ ] If sandbox exists and is running: return existing sandbox session
- [ ] If no sandbox: create new via `getOrCreateSandbox()` from sandbox package
- [ ] Pass repository URL, branch, and environment from thread/workspace context

## T3: Implement sandbox status tracking

- [ ] Define status enum: `provisioning`, `booting`, `running`, `paused`, `hibernated`, `stopped`, `error`
- [ ] Update status in database on each transition
- [ ] Add `statusChangedAt` timestamp for monitoring
- [ ] Query sandboxes by status for management operations
- [ ] Expose `getSandboxStatus(threadId)` for API consumers

## T4: Implement sandbox hibernation and cleanup on thread completion

- [ ] On thread completion (`turn_complete`): hibernate sandbox after idle timeout (5 min)
- [ ] On thread error: keep sandbox running for 15 min (debugging), then hibernate
- [ ] Implement `cleanupStale()` to find and shut down sandboxes idle > 1 hour
- [ ] Schedule cleanup on interval (every 15 minutes)
- [ ] Log all hibernation and cleanup actions

## T5: Add sandbox-related columns to thread table

- [ ] Add `sandboxId` column (nullable string) to thread table
- [ ] Add `sandboxProvider` column (nullable enum) to thread table
- [ ] Add `sandboxStatus` column (nullable enum) to thread table
- [ ] Add `sessionId` column (nullable string) for Claude session continuity
- [ ] Create Drizzle migration for schema changes
- [ ] Update thread type definitions in `@fennec/types`
