# E20-S01: Automation CRUD

## Description

Create automation management API with CRUD routes, support for trigger types (cron, PR events, GitHub mentions, manual), action types (create thread with predefined message/repo), and a cron scheduler that checks for automations due to run.

## Sprint

SPR-10 (Week 19 Day 1-2)

## Dependencies

- E03 (API Execution Services) -- actions create threads/tasks
- E07 (GitHub Webhooks) -- webhook-based triggers

## Deliverables

- Automation CRUD API routes (create, read, update, delete, enable/disable)
- Trigger type definitions (cron, PR events, GitHub mentions, manual)
- Action type definitions (create thread with predefined message/repo)
- Automation list and detail UI pages
- Cron scheduler for time-based triggers

## Files Modified/Created

- `packages/db/src/schema/automation.ts` (new)
- `apps/api/src/routes/automation.ts` (new)
- `apps/api/src/services/automation.ts` (new)
- `apps/api/src/services/cron-scheduler.ts` (new)
- `apps/web/src/app/(workspace)/automations/page.tsx` (new)
- `apps/web/src/components/automations/automation-list.tsx` (new)
- `apps/web/src/components/automations/automation-form.tsx` (new)
