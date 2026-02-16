# E27-S03: Local Harness MCP Integration

## Overview

- Epic: [E27 - Fennec MCP Server](../../README.md)
- Sprint: SPR-15
- Planned window: Week 7 Day 3-5
- Status: Not Started

## Goal

Integrate the MCP server with `fennec launch --mcp` so local agent harnesses get the same Fennec tools as cloud agents, with config generation, local auth, and bidirectional sync.

## Deliverables

- `--mcp` flag handling in `fennec launch` command
- MCP config generation for local use (temp file with local auth token)
- MCP server support for both sandbox mode (daemon token) and local mode (CLI token)
- Bidirectional sync: local agent reads Fennec state and writes back updates visible in web UI
- Temp config cleanup on harness exit

## Dependencies

- E27-S01 (MCP Server Package & Core Tools) — MCP server must be implemented
- E27-S02 (Sandbox MCP Deployment) — validates the deployment pattern that local mode mirrors
- E25-S02 (fennec launch command) — harness launch infrastructure must exist

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
