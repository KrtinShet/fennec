# E28-S03 Task Breakdown

## T1: Integration Database Schema

- [ ] Create `integration` table in `packages/db/src/schema/integration.ts`: id, workspaceId, provider (slack | telegram | discord | linear | jira), config (JSONB), status (active | paused | error), credentialId (FK to credential), createdAt, updatedAt
- [ ] Create `integration_event_log` table: id, integrationId, direction (inbound | outbound), eventType, payload (JSONB), status (delivered | failed | retried), createdAt
- [ ] Export from `@fennec/db`, run `pnpm db:push`

## T2: Integration Service & Routes

- [ ] Create `apps/api/src/services/integration.ts` with CRUD operations
- [ ] Create `apps/api/src/routes/integration.ts` with REST endpoints: GET/POST/PUT/DELETE `/workspaces/:workspaceId/integrations`
- [ ] Add `sendNotification({ db, workspaceId, event })` function that routes to the correct adapter based on workspace integrations

## T3: Slack Adapter

- [ ] Create `apps/api/src/services/integrations/slack.ts` with `SlackAdapter` class
- [ ] Inbound: `POST /webhooks/slack` endpoint — verify Slack signing secret, parse events
- [ ] Handle `@fennec` mentions in Slack: extract message, create thread, respond with thread link
- [ ] Outbound: send notifications via Slack Web API (webhook URL or bot token)
- [ ] Notification templates: task completed, task failed, sprint completed, thread activity
- [ ] Rate limiting: batch notifications with 1s debounce

## T4: Integration UI

- [ ] Add "Integrations" tab in workspace settings page
- [ ] Show list of available integrations (Slack first, others greyed out as "Coming Soon")
- [ ] Slack setup flow: enter webhook URL or OAuth for bot token, select notification channel
- [ ] Test connection button
- [ ] Toggle integration active/paused

## T5: Testing

- [ ] Service test: CRUD operations, notification routing
- [ ] Slack adapter test: webhook verification, message parsing, notification formatting
- [ ] Test event logging: all inbound/outbound events logged

---

Total Estimate: 3 days
