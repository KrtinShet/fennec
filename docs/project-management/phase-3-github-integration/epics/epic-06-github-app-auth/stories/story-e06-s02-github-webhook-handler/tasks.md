# E06-S02: Tasks

## T1: Create webhook route

- [x] Create `apps/api/src/routes/github-webhook.ts`
- [x] Register POST `/api/webhooks/github` route
- [x] Parse raw body for signature verification (before JSON parsing)
- [x] Call `verifyWebhookSignature()` from E06-S01; return 401 if invalid
- [x] Parse `X-GitHub-Event` header to determine event type
- [x] Route to appropriate handler based on event type
- [x] Return 200 immediately after accepting the event (process async)

## T2: Handle PR events

- [x] Handle `pull_request` events with actions: `opened`, `closed`, `merged`, `reopened`
- [x] On `opened`: create `github_pr` record linked to thread (if branch matches a thread)
- [x] On `closed`/`merged`: update `github_pr` record status
- [x] On `reopened`: update `github_pr` record status back to open
- [x] Extract PR metadata: number, title, body, head branch, base branch, html_url, draft status
- [x] Log unhandled PR actions for debugging

## T3: Handle issue/PR comment events

- [x] Handle `issue_comment` and `pull_request_review_comment` events
- [x] Detect `@fennec` mentions in comment body (case-insensitive regex)
- [ ] When @fennec is mentioned: extract the message after the mention (detection works, thread creation from external sources deferred)
- [ ] Create a new thread with the extracted message as the initial prompt (deferred)
- [ ] Link thread to the PR/issue via `github_pr` record (deferred)
- [ ] Include comment context (PR title, description, diff if available) in thread metadata (deferred)

## T4: Handle check run events

- [x] Handle `check_run` events with actions: `created`, `completed`, `rerequested`
- [x] Create/update `github_check_run` records with status, conclusion, head SHA
- [x] Link check runs to threads via branch name matching
- [x] Log check run results for visibility

## T5: Create DB tables

- [x] Create `packages/db/src/schema/github.ts`
- [x] Define `github_pr` table: `id`, `threadId` (FK), `prNumber`, `title`, `body`, `state`, `headBranch`, `baseBranch`, `htmlUrl`, `draft`, `installationId`, `repoFullName`, `createdAt`, `updatedAt`
- [x] Define `github_check_run` table: `id`, `threadId` (FK), `checkRunId`, `name`, `status`, `conclusion`, `headSha`, `htmlUrl`, `createdAt`, `updatedAt`
- [x] Add indexes on `threadId`, `prNumber`, `headBranch`
- [x] Export from `packages/db/src/schema/index.ts`
- [x] Generate and run Drizzle migration
