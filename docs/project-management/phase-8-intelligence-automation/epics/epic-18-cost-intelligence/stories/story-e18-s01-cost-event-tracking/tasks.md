# E18-S01: Tasks

## T1: Ensure daemon event handler captures total_cost_usd from agent result events

- [x] Locate the daemon event handler that processes agent completion events
- [x] Extract `total_cost_usd`, `input_tokens`, `output_tokens`, and `model` from the result payload
- [x] Handle missing cost data gracefully (log warning, default to 0)
- [x] Add unit tests for cost data extraction from various event shapes

## T2: Insert costEvent records with full dimensional data

- [x] Create or update `costEvent` schema in `packages/db/src/schema/`
- [x] Schema fields: `id`, `threadId`, `taskId`, `workspaceId`, `model`, `inputTokens`, `outputTokens`, `costUsd`, `createdAt`
- [x] Add foreign key constraints to thread, task, and workspace tables
- [x] Insert a cost event record for every agent turn that includes cost data
- [x] Add database index on `workspaceId` + `createdAt` for efficient aggregation queries

## T3: Create cost aggregation queries: by workspace, project, thread, time period

- [x] Create `apps/api/src/services/cost.ts` with aggregation query functions
- [x] `getCostByWorkspace(workspaceId, timeRange)` -- total cost for a workspace
- [x] `getCostByProject(projectId, timeRange)` -- total cost for a project (via thread -> project join)
- [x] `getCostByThread(threadId)` -- total cost for a thread
- [x] `getCostByTimePeriod(workspaceId, groupBy: 'day' | 'week' | 'month')` -- time series data
- [x] `getCostByModel(workspaceId, timeRange)` -- breakdown by model

## T4: Add cost summary to thread detail view

- [x] Add cost summary section to the thread detail/header area
- [x] Show total input tokens, output tokens, and USD cost for the thread
- [x] Update cost summary in real-time as new agent turns complete
- [x] Format cost display (e.g., "$1.23" or "$0.0045")
