# E11: CLI Core Infrastructure

## Overview

Build the `fennec` CLI tool with authentication, core commands, and a typed API contract. The CLI is built with Commander for command parsing and Ink for rich terminal output. It communicates with the Fennec API via a typed ORPC contract for end-to-end type safety.

## Priority

MEDIUM -- Required foundation for session sync (E12) and developer workflow.

## Dependencies

E03 (API Execution Services) -- CLI needs API endpoints to communicate with.

## Stories

| ID      | Story                                                                                | Estimate       | Status      |
| ------- | ------------------------------------------------------------------------------------ | -------------- | ----------- |
| E11-S01 | [CLI Auth & Configuration](./stories/story-e11-s01-cli-auth-configuration/README.md) | Week 9 Day 1-2 | Not Started |
| E11-S02 | [CLI Core Commands](./stories/story-e11-s02-cli-core-commands/README.md)             | Week 9 Day 2-4 | Not Started |
| E11-S03 | [CLI API Contract](./stories/story-e11-s03-cli-api-contract/README.md)               | Week 9 Day 4-5 | Not Started |

## Technical Notes

- CLI lives at `apps/cli/` using Commander + Ink
- Config stored at `~/.fennec/config.json`
- Auth supports browser OAuth flow and direct API key
- Reference terragon-labs CLI patterns at `/Users/krtinshet/Development/terragon-labs`
- Shared API client patterns from `apps/web/src/lib/client.ts`
