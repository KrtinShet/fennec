# E28-S03 Task Breakdown

## T1: Integration Database Schema

- [x] Create `integration` table in `packages/db/src/schema/integration.ts`: id, workspaceId, provider (slack | telegram | discord | linear | jira), config (JSONB), status (active | paused | error), credentialId (FK to credential), createdAt, updatedAt
- [x] Create `integration_event_log` table: id, integrationId, direction (inbound | outbound), eventType, payload (JSONB), status (delivered | failed | retried), createdAt
- [x] Export from `@fennec/db`, run `pnpm db:push`

## T2: Integration Service & Routes

- [x] Create `apps/api/src/services/integration.ts` with CRUD operations
- [x] Create `apps/api/src/routes/integration.ts` with REST endpoints: GET/POST/PUT/DELETE `/workspaces/:workspaceId/integrations`
- [x] Add `sendNotification({ db, workspaceId, event })` function that routes to the correct adapter based on workspace integrations

## T3: Slack Adapter

- [x] Create `apps/api/src/services/integrations/slack.ts` with `SlackAdapter` class
- [x] Inbound: `POST /webhooks/slack` endpoint — verify Slack signing secret, parse events
- [x] Handle `@fennec` mentions in Slack: extract message, create thread, respond with thread link
- [x] Outbound: send notifications via Slack Web API (webhook URL or bot token)
- [x] Notification templates: task completed, task failed, sprint completed, thread activity
- [x] Rate limiting: batch notifications with 1s debounce

## T4: Integration UI

- [x] Add "Integrations" tab in workspace settings page
- [x] Show list of available integrations (Slack first, others greyed out as "Coming Soon")
- [x] Slack setup flow: enter webhook URL or OAuth for bot token, select notification channel
- [x] Test connection button
- [x] Toggle integration active/paused

## T5: Testing

- [x] Service test: CRUD operations, notification routing
- [x] Slack adapter test: webhook verification, message parsing, notification formatting
- [x] Test event logging: all inbound/outbound events logged

---

Total Estimate: 3 days
