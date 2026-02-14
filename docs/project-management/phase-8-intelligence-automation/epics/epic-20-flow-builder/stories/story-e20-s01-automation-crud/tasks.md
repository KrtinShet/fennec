# E20-S01: Tasks

## T1: Create automation management API -- CRUD routes

- [ ] Define `automation` schema: `id`, `workspaceId`, `name`, `description`, `triggerType`, `triggerConfig` (JSONB), `actionType`, `actionConfig` (JSONB), `enabled`, `nextRunAt`, `lastRunAt`, `createdAt`, `updatedAt`
- [ ] Create migration for automation table
- [ ] Implement `POST /api/workspaces/:workspaceId/automations` (create)
- [ ] Implement `GET /api/workspaces/:workspaceId/automations` (list)
- [ ] Implement `GET /api/automations/:automationId` (detail)
- [ ] Implement `PATCH /api/automations/:automationId` (update)
- [ ] Implement `DELETE /api/automations/:automationId` (delete)
- [ ] Implement `POST /api/automations/:automationId/toggle` (enable/disable)

## T2: Implement trigger types: cron schedule, PR events, GitHub mentions, manual

- [ ] Define trigger type enum: `cron`, `pr_event`, `github_mention`, `manual`
- [ ] Cron trigger config: `{ schedule: string }` (cron expression)
- [ ] PR event trigger config: `{ repositoryId: string, events: ['opened', 'merged', 'commented'] }`
- [ ] GitHub mention trigger config: `{ repositoryId: string, mentionPattern: string }`
- [ ] Manual trigger config: `{}` (no additional config needed)
- [ ] Validate trigger config on create/update

## T3: Implement action types: create thread with predefined message/repo

- [ ] Define action type enum: `create_thread`, `run_task`, `send_notification`
- [ ] Create thread action config: `{ projectId: string, repositoryId: string, message: string, model: string }`
- [ ] Run task action config: `{ taskTemplateId: string }`
- [ ] Send notification action config: `{ channel: 'email' | 'in_app', message: string }`
- [ ] Validate action config on create/update

## T4: Create automation list and detail UI pages

- [ ] Create automation list page at `/workspaces/:workspaceId/automations`
- [ ] Show automation name, trigger type, last run, next run, enabled/disabled toggle
- [ ] Create automation detail page with full config display
- [ ] Create automation creation form with trigger and action configuration
- [ ] Add automation editing form (reuse creation form)

## T5: Implement cron scheduler (check automations table for next_run_at)

- [ ] Create `cron-scheduler.ts` service that runs on a periodic interval (every minute)
- [ ] Query automations where `enabled = true AND nextRunAt <= now()`
- [ ] Execute the automation's action for each matched automation
- [ ] Update `lastRunAt` to current time and calculate `nextRunAt` from cron expression
- [ ] Handle execution failures gracefully (log error, retry policy)
- [ ] Add health check endpoint for the cron scheduler
