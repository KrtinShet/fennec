# E27-S02: Sandbox MCP Deployment

## Overview

- Epic: [E27 - Fennec MCP Server](../../README.md)
- Sprint: SPR-14
- Planned window: Week 6 Day 3-5
- Status: Not Started

## Goal

Deploy the MCP server binary alongside the daemon in cloud sandboxes so that every cloud agent automatically gets Fennec tools via MCP config written by the daemon before agent spawn.

## Deliverables

- MCP server binary (`mcp-server.mjs`) deployed to `/opt/fennec/` in sandbox alongside `daemon.mjs`
- Daemon writes MCP config JSON before spawning agent harness process
- All harness adapters pass `--mcp-config` flag pointing to the generated config
- Base Docker container includes `mcp-server.mjs` binary
- Sandbox setup copies MCP binary during provisioning

## Dependencies

- E27-S01 (MCP Server Package & Core Tools) — must produce the bundled `mcp-server.mjs`
- `@fennec/daemon` — daemon orchestrates agent spawning and must write MCP config first
- `@fennec/sandbox` — sandbox setup must deploy the binary
- `containers/base/Dockerfile` — base image must include the MCP binary

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
