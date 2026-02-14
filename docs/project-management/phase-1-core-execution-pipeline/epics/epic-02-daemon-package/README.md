# E02: Daemon Package Implementation

## Overview

The daemon (`packages/daemon`) is a lightweight process that runs inside each sandbox. It manages the Claude Code agent process, captures streaming JSON output, buffers messages, and delivers them to the Fennec API via HTTP POST. The daemon communicates with the API server through a Unix socket for local control and HTTP for event delivery.

## Priority

HIGH -- Critical path. The daemon is the bridge between agent execution and the Fennec platform.

## Dependencies

- E01 (Sandbox Package) -- the daemon runs inside sandboxes provisioned by E01

## Stories

| ID      | Story                                                                               | Estimate       | Status      |
| ------- | ----------------------------------------------------------------------------------- | -------------- | ----------- |
| E02-S01 | [Daemon Core & Unix Socket Server](./stories/story-e02-s01-daemon-core/README.md)   | Week 2 Day 1-3 | Not Started |
| E02-S02 | [Claude Code Agent Adapter](./stories/story-e02-s02-claude-adapter/README.md)       | Week 2 Day 3-4 | Not Started |
| E02-S03 | [Message Buffering & Delivery](./stories/story-e02-s03-message-buffering/README.md) | Week 2 Day 4-5 | Not Started |
| E02-S04 | [Daemon Build & Bundle](./stories/story-e02-s04-build-bundle/README.md)             | Week 2 Day 5   | Not Started |

## Technical Notes

- The daemon is bundled into a single `.mjs` file via esbuild for deployment into sandboxes
- It communicates via Unix socket for control commands (ping, kill) and HTTP POST for event delivery
- Message buffering uses 1-second debounce with exponential backoff retry
- The daemon must be self-contained -- no external dependencies at runtime beyond Node.js
