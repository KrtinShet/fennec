# E13: Multi-Agent Support

## Overview

Extend the daemon to support multiple AI agent backends through a pluggable adapter framework. Each adapter knows how to build the CLI command, parse the output, and configure credentials for its agent. The daemon selects the correct adapter based on the agent type specified on the thread/task.

## Priority

MEDIUM -- Extends Fennec's value proposition beyond Claude Code.

## Dependencies

E02 (Daemon Package) -- The existing Claude adapter must be refactored into the adapter interface.

## Stories

| ID      | Story                                                                                           | Estimate        | Status      |
| ------- | ----------------------------------------------------------------------------------------------- | --------------- | ----------- |
| E13-S01 | [Agent Adapter Framework](./stories/story-e13-s01-agent-adapter-framework/README.md)            | Week 11 Day 1-2 | Not Started |
| E13-S02 | [Gemini Agent Adapter](./stories/story-e13-s02-gemini-agent-adapter/README.md)                  | Week 11 Day 2-3 | Not Started |
| E13-S03 | [Codex, Amp & OpenCode Adapters](./stories/story-e13-s03-codex-amp-opencode-adapters/README.md) | Week 11 Day 3-4 | Not Started |
| E13-S04 | [Agent Selection UI](./stories/story-e13-s04-agent-selection-ui/README.md)                      | Week 11 Day 4-5 | Not Started |

## Technical Notes

- Agent adapters live in `packages/daemon/src/`
- All adapters implement `IAgentAdapter` interface: `buildCommand()`, `parseOutput()`, `getConfigDir()`
- Output from all agents is normalized to the same `ClaudeMessage` format
- Agent registry maps agent type string to adapter instance
