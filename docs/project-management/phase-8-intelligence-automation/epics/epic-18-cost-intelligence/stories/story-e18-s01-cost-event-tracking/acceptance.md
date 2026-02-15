# E18-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Every agent execution records accurate cost data

- [x] Each agent turn that includes cost information creates a `costEvent` record
- [x] Cost records contain correct `threadId`, `taskId`, `workspaceId`, `model`, `inputTokens`, `outputTokens`, `costUsd`
- [x] Missing cost data is handled gracefully without crashing the event handler

### AC2: Costs aggregate correctly by dimension

- [x] `getCostByWorkspace` returns correct totals for a given time range
- [x] `getCostByProject` correctly joins through threads to aggregate project-level costs
- [x] `getCostByThread` returns the sum of all cost events for a thread
- [x] `getCostByTimePeriod` returns correct time-series data with proper grouping
- [x] `getCostByModel` correctly breaks down costs by model name

### AC3: Thread detail shows cost summary

- [x] Thread header or detail area displays total cost for the thread
- [x] Cost updates in real-time as new agent turns complete
- [x] Cost formatting is clear and consistent (USD with appropriate precision)

### AC4: Performance is acceptable

- [x] Aggregation queries return within 200ms for workspaces with 10,000+ cost events
- [x] Database indexes are in place for common query patterns
