# E06: GitHub App & Auth

## Overview

Set up a GitHub App for Fennec with installation token management, webhook verification, and event handling. This enables Fennec to interact with GitHub repositories on behalf of users -- reading code, creating branches, opening PRs, and responding to @fennec mentions.

## Priority

HIGH -- Critical path. All GitHub integration features depend on this epic.

## Dependencies

E01 (Sandbox Package) -- sandbox environments need git access via installation tokens.

## Stories

| ID      | Story                                                                                     | Estimate       | Status      |
| ------- | ----------------------------------------------------------------------------------------- | -------------- | ----------- |
| E06-S01 | [GitHub App Setup & Token Management](./stories/story-e06-s01-github-app-setup/README.md) | Week 5 Day 1-3 | Not Started |
| E06-S02 | [GitHub Webhook Handler](./stories/story-e06-s02-github-webhook-handler/README.md)        | Week 5 Day 3-5 | Not Started |

## Technical Notes

- GitHub App authentication uses JWT for app-level auth and installation tokens for repo-level operations
- Installation tokens expire after 1 hour and must be cached/refreshed
- Webhook payloads are verified via HMAC-SHA256 signature
- Env vars: `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_WEBHOOK_SECRET`
- Types live in `packages/types/src/github.ts`
