# E07-S02: PR Creation & Management

## Description

Automate pull request creation when threads complete. Uses AI to generate PR titles and descriptions from git diffs, creates draft PRs by default, and tracks PR status in the database. PR links are surfaced in the thread UI.

## Sprint

SPR-04 (Week 7 Day 2-4)

## Dependencies

- E07-S01 (Branch Management) -- needs git operations and branch names
- E06 (GitHub App & Auth) -- needs installation tokens for GitHub API calls

## Deliverables

- `apps/api/src/services/pr-content.ts` -- AI-generated PR title and body
- `apps/api/src/services/commit-message.ts` -- AI-generated commit messages
- Auto-PR creation on thread completion
- PR link in thread UI

## Files Modified/Created

- `apps/api/src/services/pr-content.ts`
- `apps/api/src/services/commit-message.ts`
- `apps/api/src/routes/` (thread completion handler update)
- `apps/web/src/components/` (thread view -- PR link)
