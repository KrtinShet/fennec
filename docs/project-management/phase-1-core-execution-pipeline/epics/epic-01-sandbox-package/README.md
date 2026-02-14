# E01: Sandbox Package Implementation

## Overview

The sandbox package (`packages/sandbox`) provides the abstraction layer for provisioning and managing isolated execution environments where AI agents run. It supports multiple providers (Docker for local dev, E2B for production, with Daytona as a future option) behind a unified interface.

## Priority

HIGH -- Critical path. All agent execution depends on this package.

## Dependencies

None. This is the foundational package.

## Stories

| ID      | Story                                                                                        | Estimate       | Status      |
| ------- | -------------------------------------------------------------------------------------------- | -------------- | ----------- |
| E01-S01 | [Sandbox Provider Interfaces & Types](./stories/story-e01-s01-provider-interfaces/README.md) | Week 1 Day 1-2 | Not Started |
| E01-S02 | [Docker Provider (Local Dev)](./stories/story-e01-s02-docker-provider/README.md)             | Week 1 Day 2-3 | Not Started |
| E01-S03 | [E2B Provider (Production)](./stories/story-e01-s03-e2b-provider/README.md)                  | Week 1 Day 3-5 | Not Started |
| E01-S04 | [Sandbox Orchestration](./stories/story-e01-s04-sandbox-orchestration/README.md)             | Week 2 Day 1-2 | Not Started |

## Technical Notes

- Reference terragon-labs sandbox implementation at `/Users/krtinshet/Development/terragon-labs`
- Package lives at `packages/sandbox/`
- Must follow `@fennec/sandbox` naming convention
- All providers implement the same `ISandboxProvider` interface
