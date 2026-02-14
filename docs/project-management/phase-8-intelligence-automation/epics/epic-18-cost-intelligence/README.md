# E18: Cost Intelligence

## Overview

Implement comprehensive cost tracking for all agent executions. Capture per-turn cost events (model, tokens, USD), aggregate costs by workspace/project/thread/time period, and provide budget controls with warnings, hard stops, and model auto-downgrade.

## Priority

MEDIUM -- Important for production cost management but not blocking core functionality.

## Dependencies

E03 (API Execution Services) -- daemon must emit cost events from agent result data.

## Stories

| ID      | Story                                                                        | Estimate        | Status      |
| ------- | ---------------------------------------------------------------------------- | --------------- | ----------- |
| E18-S01 | [Cost Event Tracking](./stories/story-e18-s01-cost-event-tracking/README.md) | Week 17 Day 1-2 | Not Started |
| E18-S02 | [Cost Dashboard](./stories/story-e18-s02-cost-dashboard/README.md)           | Week 17 Day 2-4 | Not Started |
| E18-S03 | [Budget Controls](./stories/story-e18-s03-budget-controls/README.md)         | Week 17 Day 4-5 | Not Started |

## Technical Notes

- Cost events are captured in the daemon event handler from `total_cost_usd` in agent result events
- Cost records stored in `costEvent` table with foreign keys to thread, task, and workspace
- Aggregation queries needed for dashboard: by workspace, project, thread, time period
- Budget controls stored in workspace settings
- Model auto-downgrade logic: Opus -> Sonnet -> Haiku based on remaining budget
