# E27-S01: MCP Server Package & Core Tools

## Overview

- Epic: [E27 - Fennec MCP Server](../../README.md)
- Sprint: SPR-14
- Planned window: Week 6 Day 1-3
- Status: Not Started

## Goal

Create the `packages/mcp-server/` package with 6 lean, batch-capable tools that serve as the agent's project-management primitives, bundled to a single `.mjs` file for sandbox deployment.

## Deliverables

- `packages/mcp-server/` package with `@modelcontextprotocol/sdk` dependency
- 6 MCP tools: `fennec_get_context`, `fennec_list_tasks`, `fennec_create_task`, `fennec_update_task`, `fennec_send_message`, `fennec_search_knowledge`
- Batch support for `fennec_create_task` and `fennec_update_task` (accept single item or array)
- Stdio transport server entry point
- Auth via `FENNEC_TOKEN` env var with validation on startup
- HTTP API client for communicating with Fennec API
- esbuild bundler producing `mcp-server.mjs` (mirrors daemon bundling pattern)
- Unit tests with mock API responses for all 6 tools

## Dependencies

- `@modelcontextprotocol/sdk` — MCP protocol implementation
- `@fennec/types` — shared type definitions for tasks, threads, projects
- Fennec API must have endpoints for tasks, threads, context, and knowledge search

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
