# E07-S02: Tasks

## T1: Create AI-generated PR content service

- [x] Create `apps/api/src/services/pr-content.ts`
- [x] Implement `generatePRTitle(diff: string, threadContext: string): Promise<string>` (uses heuristics with TODO for AI)
- [x] Implement `generatePRBody(diff: string, threadMessages: Message[]): Promise<string>` (uses heuristics with TODO for AI)
- [x] PR body should include: summary of changes, list of files modified, thread reference
- [x] Use structured prompt with git diff and thread conversation as context
- [x] Limit diff input to prevent exceeding token limits (truncate large diffs)

## T2: Create AI-generated commit message service

- [x] Create `apps/api/src/services/commit-message.ts`
- [x] Implement `generateCommitMessage(diff: string, context: string): Promise<string>` (uses heuristics with TODO for AI)
- [x] Follow conventional commit format: `type(scope): description`
- [x] Support multi-line commit messages with body for larger changes
- [x] Fall back to generic message if AI generation fails

## T3: Implement auto-PR creation on thread completion

- [x] Hook into thread completion event (when agent finishes and changes exist)
- [x] Call `generatePRTitle()` and `generatePRBody()` with thread context
- [x] Create draft PR via GitHub API using installation token
- [x] Store PR metadata in `github_pr` table (from E06-S02)
- [x] Handle PR creation failures gracefully (log error, notify user)

## T4: Implement PR status tracking

- [x] Update `github_pr` record when PR is created with `htmlUrl`, `prNumber`, `draft` status
- [x] Query PR status from `github_pr` table for thread display
- [x] Implement `getPRForThread(threadId): GitHubPullRequest | null`

## T5: Add PR link to thread UI

- [x] Add PR link component to thread detail view
- [x] Show PR status badge (draft, open, merged, closed)
- [x] Link opens PR in new tab on GitHub
- [x] Show "No PR" state when thread has no associated PR
