# Phase 3: GitHub Integration

## Overview

Phase 3 connects Fennec to GitHub, enabling agents to interact with repositories, create branches, open pull requests, and respond to GitHub events. This phase bridges the autonomous agent execution pipeline (Phase 1) with the developer's existing GitHub workflow.

This phase **can be parallelized with Phase 2** (Realtime Streaming) as the dependencies are independent.

## Goals

- Set up a GitHub App with installation token management and webhook verification
- Handle GitHub webhook events (PR events, issue comments, @fennec mentions)
- Implement git operations within sandboxed environments (clone, branch, commit, push)
- Automate PR creation with AI-generated titles, descriptions, and commit messages
- Build a checkpoint flow that commits and pushes agent work at each turn completion

## Epics

| ID  | Epic                                                                                     | Priority | Dependencies                   | Sprint |
| --- | ---------------------------------------------------------------------------------------- | -------- | ------------------------------ | ------ |
| E06 | [GitHub App & Auth](./epics/epic-06-github-app-auth/README.md)                           | HIGH     | E01 (sandbox needs git access) | SPR-03 |
| E07 | [Git Operations & PR Automation](./epics/epic-07-git-operations-pr-automation/README.md) | MEDIUM   | E06, E01                       | SPR-04 |

## Timeline

- **SPR-03** (Week 5-6): GitHub App setup, webhook handler
- **SPR-04** (Week 7-8): Branch management, PR automation, checkpoint flow

## Success Criteria

- [x] GitHub App generates installation tokens for authorized repos
- [x] Webhook signatures validate correctly; events are processed reliably
- [ ] @fennec mentions in GitHub issues/PRs create threads in Fennec (deferred — requires external thread creation)
- [x] PR events (opened, closed, merged) update DB records
- [x] Branches follow consistent naming: `fennec/<thread-slug>-<hash>`
- [x] Blobless clone and upstream sync work within sandboxes
- [x] Thread completion auto-creates a draft PR with AI-generated description
- [x] Checkpoint flow: agent completes turn -> commit -> push -> PR
- [x] Merge conflicts are detected and reported to the user
