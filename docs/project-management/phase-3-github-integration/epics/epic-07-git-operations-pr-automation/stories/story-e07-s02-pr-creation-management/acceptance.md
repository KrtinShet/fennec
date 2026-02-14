# E07-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Thread completion auto-creates a draft PR

- [ ] When a thread completes with git changes, a draft PR is created on GitHub
- [ ] PR title is AI-generated and descriptive of the changes
- [ ] PR body includes a summary, file list, and thread reference
- [ ] PR is created as draft by default
- [ ] PR creation failure does not block thread completion

### AC2: AI-generated content is high quality

- [ ] Commit messages follow conventional commit format
- [ ] PR titles are concise (under 72 characters)
- [ ] PR bodies are structured and informative
- [ ] Large diffs are handled without exceeding token limits

### AC3: PR status is visible in thread view

- [ ] Thread detail view shows PR link when a PR exists
- [ ] PR status badge displays correctly (draft, open, merged, closed)
- [ ] Clicking PR link opens GitHub in a new tab
- [ ] Threads without PRs show appropriate empty state
