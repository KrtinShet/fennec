# E07: Git Operations & PR Automation

## Overview

Implement git operations within sandboxed environments and automate pull request creation. This epic covers branch naming conventions, blobless cloning, AI-generated commit messages and PR descriptions, and the checkpoint flow that commits and pushes agent work at each turn completion.

## Priority

MEDIUM -- Depends on E06 (GitHub App auth) and E01 (sandbox package).

## Dependencies

- E06 (GitHub App & Auth) -- needs installation tokens for GitHub API access
- E01 (Sandbox Package) -- git operations run inside sandboxed environments

## Stories

| ID      | Story                                                                                     | Estimate       | Status      |
| ------- | ----------------------------------------------------------------------------------------- | -------------- | ----------- |
| E07-S01 | [Branch Management & Git Operations](./stories/story-e07-s01-branch-management/README.md) | Week 7 Day 1-2 | Not Started |
| E07-S02 | [PR Creation & Management](./stories/story-e07-s02-pr-creation-management/README.md)      | Week 7 Day 2-4 | Not Started |
| E07-S03 | [Git Checkpoint Flow](./stories/story-e07-s03-git-checkpoint-flow/README.md)              | Week 7 Day 4-5 | Not Started |

## Technical Notes

- Branch naming: `fennec/<thread-slug>-<hash>` for uniqueness and traceability
- Blobless clone (`--filter=blob:none`) reduces clone time for large repos
- AI-generated content uses the thread context and git diff as input
- Draft PRs are created by default to allow review before merging
- Checkpoint flow runs after every agent turn completion
