# E47-S05 - Tool Call Routing

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Route tool calls through the protocol layer with input/output schema validation. Tools are defined in the protocol, and each agent adapter translates them to its native tool format. Tool results flow back through the protocol.

## Deliverables

- `ToolRouter` class that validates tool call inputs against registered schemas
- Protocol-level tool definition registry (tools available to agents)
- Bidirectional translation: protocol `ToolUse` → agent-native format, agent tool result → protocol `ToolResult`
- Schema validation for tool call arguments and results

## Dependencies

- E47-S01 (Agent Protocol Types) — needs `ToolUse`, `ToolResult`, `ToolDefinition` types
- E47-S02 (Claude CLI Adapter) — Claude adapter must translate tool formats

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
