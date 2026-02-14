# E20: Flow Builder & Automations

## Overview

Create a visual flow builder for multi-step automation pipelines. Users can define triggers (cron, webhooks, manual), actions (create thread, run task, send notification), and conditions (if/else based on output). Flows execute with step-by-step tracking and human-in-the-loop approval gates.

## Priority

LOW -- Advanced feature for Phase 3+. Depends on stable execution and GitHub webhook infrastructure.

## Dependencies

- E03 (API Execution Services) -- actions execute via the task/thread system
- E07 (GitHub Webhooks) -- webhook-based triggers for flow execution

## Stories

| ID      | Story                                                                            | Estimate        | Status      |
| ------- | -------------------------------------------------------------------------------- | --------------- | ----------- |
| E20-S01 | [Automation CRUD](./stories/story-e20-s01-automation-crud/README.md)             | Week 19 Day 1-2 | Not Started |
| E20-S02 | [Flow Builder UI](./stories/story-e20-s02-flow-builder-ui/README.md)             | Week 19 Day 2-5 | Not Started |
| E20-S03 | [Flow Execution Engine](./stories/story-e20-s03-flow-execution-engine/README.md) | Week 20 Day 1-3 | Not Started |

## Technical Notes

- ReactFlow library for the node-based visual canvas
- Flow definitions stored as JSONB in the database
- Trigger types: cron schedule, PR events, GitHub mentions, manual
- Action types: create thread, run task, send notification
- Condition types: if/else based on task output, status, cost
- Approval gates use the `flow_approval` table for human-in-the-loop control
- Cron scheduler checks `automations` table for `next_run_at`
