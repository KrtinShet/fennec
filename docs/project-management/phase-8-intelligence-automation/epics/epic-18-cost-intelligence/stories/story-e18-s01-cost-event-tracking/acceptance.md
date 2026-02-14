# E18-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Every agent execution records accurate cost data

- [ ] Each agent turn that includes cost information creates a `costEvent` record
- [ ] Cost records contain correct `threadId`, `taskId`, `workspaceId`, `model`, `inputTokens`, `outputTokens`, `costUsd`
- [ ] Missing cost data is handled gracefully without crashing the event handler

### AC2: Costs aggregate correctly by dimension

- [ ] `getCostByWorkspace` returns correct totals for a given time range
- [ ] `getCostByProject` correctly joins through threads to aggregate project-level costs
- [ ] `getCostByThread` returns the sum of all cost events for a thread
- [ ] `getCostByTimePeriod` returns correct time-series data with proper grouping
- [ ] `getCostByModel` correctly breaks down costs by model name

### AC3: Thread detail shows cost summary

- [ ] Thread header or detail area displays total cost for the thread
- [ ] Cost updates in real-time as new agent turns complete
- [ ] Cost formatting is clear and consistent (USD with appropriate precision)

### AC4: Performance is acceptable

- [ ] Aggregation queries return within 200ms for workspaces with 10,000+ cost events
- [ ] Database indexes are in place for common query patterns
