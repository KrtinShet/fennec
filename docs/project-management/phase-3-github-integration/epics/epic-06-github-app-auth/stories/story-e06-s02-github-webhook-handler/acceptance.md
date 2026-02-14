# E06-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: @fennec mentions in GitHub create threads

- [ ] Commenting "@fennec fix this bug" on a PR creates a new thread in Fennec
- [ ] Thread contains the extracted message and PR context
- [ ] Thread is linked to the PR via `github_pr` record
- [ ] Case-insensitive matching works (@Fennec, @FENNEC)

### AC2: PR events update DB records

- [ ] Opening a PR creates a `github_pr` record with correct metadata
- [ ] Closing a PR updates the record state to "closed"
- [ ] Merging a PR updates the record state to "merged"
- [ ] Reopening a PR updates the record state back to "open"

### AC3: Webhook security is enforced

- [ ] Requests with invalid signatures return 401
- [ ] Requests with missing `X-Hub-Signature-256` header return 401
- [ ] Valid requests return 200 and are processed
- [ ] Webhook endpoint does not expose error details to callers

### AC4: DB tables exist and are properly indexed

- [ ] `github_pr` table exists with all required columns
- [ ] `github_check_run` table exists with all required columns
- [ ] Foreign key to thread table is enforced
- [ ] Indexes on `threadId`, `prNumber`, `headBranch` are created
- [ ] Migration runs cleanly on fresh database
