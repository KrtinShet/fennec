# E03: API Execution Services

## Overview

This epic wires the sandbox and daemon packages into the API server. It delivers the daemon event ingestion endpoint, sandbox lifecycle management service, and the thread queue processor that orchestrates the full execution flow: dequeue thread -> boot sandbox -> run agent -> stream results back.

## Priority

HIGH -- Critical path. This is where the execution pipeline comes together.

## Dependencies

- E01 (Sandbox Package) -- sandbox creation and management
- E02 (Daemon Package) -- event types and daemon lifecycle

## Stories

| ID      | Story                                                                            | Estimate       | Status      |
| ------- | -------------------------------------------------------------------------------- | -------------- | ----------- |
| E03-S01 | [Daemon Event Endpoint](./stories/story-e03-s01-daemon-event-endpoint/README.md) | Week 3 Day 1-2 | Not Started |
| E03-S02 | [Sandbox Manager Service](./stories/story-e03-s02-sandbox-manager/README.md)     | Week 3 Day 2-3 | Not Started |
| E03-S03 | [Thread Queue Processor](./stories/story-e03-s03-thread-queue/README.md)         | Week 3 Day 3-5 | Not Started |
| E03-S04 | [Execution Integration Test](./stories/story-e03-s04-integration-test/README.md) | Week 3 Day 5   | Not Started |

## Technical Notes

- API server lives at `apps/api/`
- Uses Hono framework for HTTP routing
- Database access via Drizzle ORM (`packages/db`)
- All routes require authentication except daemon event endpoint (uses daemon token)
