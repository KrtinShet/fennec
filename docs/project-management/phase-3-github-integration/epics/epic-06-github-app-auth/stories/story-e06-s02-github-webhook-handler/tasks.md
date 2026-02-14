# E06-S02: Tasks

## T1: Create webhook route

- [ ] Create `apps/api/src/routes/github-webhook.ts`
- [ ] Register POST `/api/webhooks/github` route
- [ ] Parse raw body for signature verification (before JSON parsing)
- [ ] Call `verifyWebhookSignature()` from E06-S01; return 401 if invalid
- [ ] Parse `X-GitHub-Event` header to determine event type
- [ ] Route to appropriate handler based on event type
- [ ] Return 200 immediately after accepting the event (process async)

## T2: Handle PR events

- [ ] Handle `pull_request` events with actions: `opened`, `closed`, `merged`, `reopened`
- [ ] On `opened`: create `github_pr` record linked to thread (if branch matches a thread)
- [ ] On `closed`/`merged`: update `github_pr` record status
- [ ] On `reopened`: update `github_pr` record status back to open
- [ ] Extract PR metadata: number, title, body, head branch, base branch, html_url, draft status
- [ ] Log unhandled PR actions for debugging

## T3: Handle issue/PR comment events

- [ ] Handle `issue_comment` and `pull_request_review_comment` events
- [ ] Detect `@fennec` mentions in comment body (case-insensitive regex)
- [ ] When @fennec is mentioned: extract the message after the mention
- [ ] Create a new thread with the extracted message as the initial prompt
- [ ] Link thread to the PR/issue via `github_pr` record
- [ ] Include comment context (PR title, description, diff if available) in thread metadata

## T4: Handle check run events

- [ ] Handle `check_run` events with actions: `created`, `completed`, `rerequested`
- [ ] Create/update `github_check_run` records with status, conclusion, head SHA
- [ ] Link check runs to threads via branch name matching
- [ ] Log check run results for visibility

## T5: Create DB tables

- [ ] Create `packages/db/src/schema/github.ts`
- [ ] Define `github_pr` table: `id`, `threadId` (FK), `prNumber`, `title`, `body`, `state`, `headBranch`, `baseBranch`, `htmlUrl`, `draft`, `installationId`, `repoFullName`, `createdAt`, `updatedAt`
- [ ] Define `github_check_run` table: `id`, `threadId` (FK), `checkRunId`, `name`, `status`, `conclusion`, `headSha`, `htmlUrl`, `createdAt`, `updatedAt`
- [ ] Add indexes on `threadId`, `prNumber`, `headBranch`
- [ ] Export from `packages/db/src/schema/index.ts`
- [ ] Generate and run Drizzle migration
