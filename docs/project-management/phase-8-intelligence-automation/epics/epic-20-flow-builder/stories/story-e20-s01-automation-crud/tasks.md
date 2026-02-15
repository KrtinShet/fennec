# E20-S01: Tasks

## T1: Create automation management API -- CRUD routes

- [x] Define `automation` schema: `id`, `workspaceId`, `name`, `description`, `triggerType`, `triggerConfig` (JSONB), `actionType`, `actionConfig` (JSONB), `enabled`, `nextRunAt`, `lastRunAt`, `createdAt`, `updatedAt`
- [x] Create migration for automation table
- [x] Implement `POST /api/workspaces/:workspaceId/automations` (create)
- [x] Implement `GET /api/workspaces/:workspaceId/automations` (list)
- [x] Implement `GET /api/automations/:automationId` (detail)
- [x] Implement `PATCH /api/automations/:automationId` (update)
- [x] Implement `DELETE /api/automations/:automationId` (delete)
- [x] Implement `POST /api/automations/:automationId/toggle` (enable/disable)

## T2: Implement trigger types: cron schedule, PR events, GitHub mentions, manual

- [x] Define trigger type enum: `cron`, `pr_event`, `github_mention`, `manual`
- [x] Cron trigger config: `{ schedule: string }` (cron expression)
- [x] PR event trigger config: `{ repositoryId: string, events: ['opened', 'merged', 'commented'] }`
- [x] GitHub mention trigger config: `{ repositoryId: string, mentionPattern: string }`
- [x] Manual trigger config: `{}` (no additional config needed)
- [x] Validate trigger config on create/update

## T3: Implement action types: create thread with predefined message/repo

- [x] Define action type enum: `create_thread`, `run_task`, `send_notification`
- [x] Create thread action config: `{ projectId: string, repositoryId: string, message: string, model: string }`
- [x] Run task action config: `{ taskTemplateId: string }`
- [x] Send notification action config: `{ channel: 'email' | 'in_app', message: string }`
- [x] Validate action config on create/update

## T4: Create automation list and detail UI pages

- [x] Create automation list page at `/workspaces/:workspaceId/automations`
- [x] Show automation name, trigger type, last run, next run, enabled/disabled toggle
- [x] Create automation detail page with full config display
- [x] Create automation creation form with trigger and action configuration
- [x] Add automation editing form (reuse creation form)

## T5: Implement cron scheduler (check automations table for next_run_at)

- [x] Create `cron-scheduler.ts` service that runs on a periodic interval (every minute)
- [x] Query automations where `enabled = true AND nextRunAt <= now()`
- [x] Execute the automation's action for each matched automation
- [x] Update `lastRunAt` to current time and calculate `nextRunAt` from cron expression
- [x] Handle execution failures gracefully (log error, retry policy)
- [x] Add health check endpoint for the cron scheduler
