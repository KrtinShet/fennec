# E06-S02: GitHub Webhook Handler

## Description

Create the webhook endpoint that receives GitHub events and processes them into Fennec's data model. PR events update the `github_pr` table, issue/PR comment events with @fennec mentions create new threads, and check run events update the `github_check_run` table.

## Sprint

SPR-03 (Week 5 Day 3-5)

## Dependencies

E06-S01 (GitHub App Setup) -- needs webhook signature verification and types.

## Deliverables

- `apps/api/src/routes/github-webhook.ts` -- POST /api/webhooks/github endpoint
- DB tables: `github_pr`, `github_check_run` in `packages/db`
- Event handlers for PR, issue comment, and check run events

## Files Modified/Created

- `apps/api/src/routes/github-webhook.ts`
- `packages/db/src/schema/github.ts`
- `packages/db/src/schema/index.ts` (re-export)
- `packages/db/drizzle/` (migration files)
