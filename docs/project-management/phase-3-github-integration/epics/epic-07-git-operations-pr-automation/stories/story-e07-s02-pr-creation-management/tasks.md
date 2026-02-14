# E07-S02: Tasks

## T1: Create AI-generated PR content service

- [ ] Create `apps/api/src/services/pr-content.ts`
- [ ] Implement `generatePRTitle(diff: string, threadContext: string): Promise<string>`
- [ ] Implement `generatePRBody(diff: string, threadMessages: Message[]): Promise<string>`
- [ ] PR body should include: summary of changes, list of files modified, thread reference
- [ ] Use structured prompt with git diff and thread conversation as context
- [ ] Limit diff input to prevent exceeding token limits (truncate large diffs)

## T2: Create AI-generated commit message service

- [ ] Create `apps/api/src/services/commit-message.ts`
- [ ] Implement `generateCommitMessage(diff: string, context: string): Promise<string>`
- [ ] Follow conventional commit format: `type(scope): description`
- [ ] Support multi-line commit messages with body for larger changes
- [ ] Fall back to generic message if AI generation fails

## T3: Implement auto-PR creation on thread completion

- [ ] Hook into thread completion event (when agent finishes and changes exist)
- [ ] Call `generatePRTitle()` and `generatePRBody()` with thread context
- [ ] Create draft PR via GitHub API using installation token
- [ ] Store PR metadata in `github_pr` table (from E06-S02)
- [ ] Handle PR creation failures gracefully (log error, notify user)

## T4: Implement PR status tracking

- [ ] Update `github_pr` record when PR is created with `htmlUrl`, `prNumber`, `draft` status
- [ ] Query PR status from `github_pr` table for thread display
- [ ] Implement `getPRForThread(threadId): GitHubPullRequest | null`

## T5: Add PR link to thread UI

- [ ] Add PR link component to thread detail view
- [ ] Show PR status badge (draft, open, merged, closed)
- [ ] Link opens PR in new tab on GitHub
- [ ] Show "No PR" state when thread has no associated PR
