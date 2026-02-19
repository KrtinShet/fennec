# Thread Table Audit — Column Classification

## Purpose

Catalog every column in the `thread` table and classify it as **Conversation-UI** (belongs in the new `conversation` table) or **Execution-Infrastructure** (belongs in the new `execution_context` table).

---

## Column Classification

| Column               | Category                 | Rationale                                                                   |
| -------------------- | ------------------------ | --------------------------------------------------------------------------- |
| `id`                 | Both (PK)                | Primary key — each new table gets its own id                                |
| `title`              | Conversation-UI          | User-facing label for the thread                                            |
| `workspaceId`        | Both                     | Scoping — both tables need workspace isolation                              |
| `projectId`          | Both                     | Scoping — both tables need project context                                  |
| `type`               | Conversation-UI          | Thread type (freeform/planning/debug/brainstorm/meeting_notes) — UI concern |
| `agentType`          | Conversation-UI          | Which agent is conversing — presentation concern                            |
| `agentModel`         | Conversation-UI          | Model label — presentation concern                                          |
| `status`             | Conversation-UI          | Thread status (active/working/awaiting_input/complete/archived/locked)      |
| `messageCount`       | Conversation-UI          | Counter for UI display (badge, preview)                                     |
| `lastMessagePreview` | Conversation-UI          | Truncated text for sidebar listing                                          |
| `sandboxId`          | Execution-Infrastructure | Links to the provisioned sandbox instance                                   |
| `sandboxProvider`    | Execution-Infrastructure | Which provider (docker/e2b/daytona/mock)                                    |
| `sandboxStatus`      | Execution-Infrastructure | Lifecycle state of the sandbox                                              |
| `bootingSubstatus`   | Execution-Infrastructure | Detailed progress during sandbox boot                                       |
| `sessionId`          | Execution-Infrastructure | Claude CLI session ID for `--resume`                                        |
| `daemonToken`        | Execution-Infrastructure | Auth token for daemon communication                                         |
| `lockedBy`           | Execution-Infrastructure | User/task holding the execution lock                                        |
| `lockType`           | Execution-Infrastructure | Lock type (local/cloud)                                                     |
| `lockedAt`           | Execution-Infrastructure | When the lock was acquired                                                  |
| `featureBranch`      | Execution-Infrastructure | Git branch created by sandbox setup                                         |
| `diffFilesChanged`   | Execution-Infrastructure | Diff stat — files changed                                                   |
| `diffInsertions`     | Execution-Infrastructure | Diff stat — lines added                                                     |
| `diffDeletions`      | Execution-Infrastructure | Diff stat — lines removed                                                   |
| `createdAt`          | Both                     | Timestamp — both tables need this                                           |
| `updatedAt`          | Both                     | Timestamp — both tables need this                                           |

---

## Service Usage Audit

### `apps/api/src/services/thread.ts` — Lock management & CRUD

| Field(s) Used                              | Operation                       | Category                               |
| ------------------------------------------ | ------------------------------- | -------------------------------------- |
| `lockedBy`, `lockedAt`, `lockType`         | `acquireLock`                   | Execution                              |
| `lockedBy`, `lockedAt`, `lockType`         | `releaseLock`                   | Execution                              |
| `lockedBy`, `lockedAt`                     | `isThreadLocked`                | Execution                              |
| `status`                                   | `validateLockEligibility`       | Execution (checks "working"/"booting") |
| `title`, `type`, `agentType`, `agentModel` | `createThread`, `updateThread`  | Conversation                           |
| `messageCount`, `lastMessagePreview`       | `createThread`, `createMessage` | Conversation                           |

### `apps/api/src/services/turn-processor.ts` — Turn dispatch

| Field(s) Used                       | Operation              | Category  |
| ----------------------------------- | ---------------------- | --------- |
| `lockedBy`                          | Lock check (re-queue)  | Execution |
| `sandboxStatus`, `bootingSubstatus` | Sandbox provisioning   | Execution |
| `sessionId`                         | Daemon message payload | Execution |
| `workspaceId`, `projectId`          | Context compilation    | Both      |

### `apps/api/src/services/queue.ts` — Task queue execution

| Field(s) Used                       | Operation              | Category  |
| ----------------------------------- | ---------------------- | --------- |
| `lockedBy`, `lockedAt`              | Atomic lock acquire    | Execution |
| `sandboxStatus`, `bootingSubstatus` | Sandbox provisioning   | Execution |
| `sessionId`                         | Daemon message payload | Execution |
| `workspaceId`, `projectId`          | Context compilation    | Both      |

### `apps/api/src/services/sandbox-manager.ts` — Sandbox lifecycle

| Field(s) Used                                                                    | Operation                     | Category  |
| -------------------------------------------------------------------------------- | ----------------------------- | --------- |
| `sandboxId`, `sandboxProvider`, `sandboxStatus`                                  | `getOrCreateSandboxForThread` | Execution |
| `sandboxStatus`, `bootingSubstatus`                                              | `updateSandboxStatus`         | Execution |
| `featureBranch`                                                                  | Persisted after setup         | Execution |
| `sessionId`                                                                      | Set to sandboxId              | Execution |
| `sandboxId`, `sandboxProvider`, `sandboxStatus`                                  | `hibernateThreadSandbox`      | Execution |
| `sandboxId`, `sandboxProvider`, `sandboxStatus`                                  | `extendThreadSandboxLife`     | Execution |
| `sandboxId`, `sandboxProvider`, `sandboxStatus`, `bootingSubstatus`, `sessionId` | `getThreadSandboxStatus`      | Execution |
| `sandboxId`, `sandboxProvider`, `sandboxStatus`                                  | `getThreadSandboxEnv`         | Execution |
| `sandboxStatus`, `updatedAt`                                                     | `cleanupStaleSandboxes`       | Execution |

### `apps/api/src/services/daemon-event.ts` — Daemon event ingestion

| Field(s) Used                        | Operation                   | Category     |
| ------------------------------------ | --------------------------- | ------------ |
| `sandboxStatus`, `bootingSubstatus`  | Error transition            | Execution    |
| `sessionId`                          | Capture from result events  | Execution    |
| `messageCount`, `lastMessagePreview` | Increment on message insert | Conversation |
| `workspaceId`, `projectId`           | Cost event lookup           | Both         |

---

## Frontend Usage Audit

### `apps/web/src/api/thread.ts` — TanStack Query hooks

| Fields Used                                | Hook                                  | Category     |
| ------------------------------------------ | ------------------------------------- | ------------ |
| Full `ExtendedThread` shape                | `useGetThreads`                       | Conversation |
| Full `ExtendedThread` shape                | `useGetThread`                        | Conversation |
| `title`, `type`, `agentType`, `agentModel` | `useCreateThread`                     | Conversation |
| `title`, `type`, `agentType`, `agentModel` | `useUpdateThread`                     | Conversation |
| `Message[]`                                | `useGetMessages`                      | Conversation |
| Thread id only                             | `useDeleteThread`, `useArchiveThread` | Conversation |

### `apps/web/src/types/chat.ts` — Frontend type definitions

| Type             | Fields                                                                    | Category     |
| ---------------- | ------------------------------------------------------------------------- | ------------ |
| `Thread`         | `id`, `workspaceId`, `projectId`, `title`, `status`                       | Conversation |
| `ExtendedThread` | + `type`, `agentType`, `agentModel`, `messageCount`, `lastMessagePreview` | Conversation |
| `ThreadStatus`   | Status enum                                                               | Conversation |
| `ThreadType`     | Type enum                                                                 | Conversation |
| `AgentType`      | Agent enum                                                                | Conversation |

**Note:** The frontend does NOT directly use any execution fields (`sandboxId`, `sandboxStatus`, etc.). All sandbox/execution status is consumed via WebSocket events or derived from thread status.

---

## Summary

- **11 columns** are Conversation-UI concerns
- **13 columns** are Execution-Infrastructure concerns
- **4 columns** (`id`, `workspaceId`, `projectId`, `createdAt`/`updatedAt`) are shared by both
- All 5 API service files read/write execution fields directly on the `thread` table
- The frontend only consumes conversation-level fields
- The separation is clean — no column serves both concerns simultaneously
