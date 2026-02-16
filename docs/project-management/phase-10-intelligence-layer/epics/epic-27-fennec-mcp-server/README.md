# E27: Fennec MCP Server

## Overview

Create a lean, batch-capable MCP server that serves as the universal tool layer for all Fennec agent harnesses. The server exposes 6 project-management primitives (context, tasks, messages, knowledge) over stdio transport, deploys alongside the daemon in cloud sandboxes, and integrates with local harnesses via `fennec launch --mcp`. Every agent — cloud or local — gets the same Fennec tools automatically.

## Priority

HIGH — The MCP server is the agent's only interface for reading and writing Fennec state. Without it, agents cannot create tasks, update progress, send messages, or search knowledge. It is the bridge between agent execution and the Fennec platform.

## Dependencies

- E25-S02 (fennec launch command) — integration point for local MCP server
- E24-S01 (thread intelligence) — context compiler pre-loads knowledge into system prompt; MCP tools complement (not duplicate) this
- `@fennec/daemon` — daemon writes MCP config and spawns agent with `--mcp-config`
- `@fennec/sandbox` — sandbox setup deploys mcp-server.mjs binary

## Stories

| ID      | Story                                                                             | Estimate       | Status      |
| ------- | --------------------------------------------------------------------------------- | -------------- | ----------- |
| E27-S01 | [MCP Server Package & Core Tools](./stories/E27-S01-mcp-server-package/README.md) | Week 6 Day 1-3 | Not Started |
| E27-S02 | [Sandbox MCP Deployment](./stories/E27-S02-sandbox-mcp-deployment/README.md)      | Week 6 Day 3-5 | Not Started |
| E27-S03 | [Local Harness MCP Integration](./stories/E27-S03-local-harness-mcp/README.md)    | Week 7 Day 3-5 | Not Started |

## Sprint Coverage

- SPR-14: E27-S01, E27-S02
- SPR-15: E27-S03

## Technical Notes

- **6 lean tools** — `fennec_get_context`, `fennec_list_tasks`, `fennec_create_task`, `fennec_update_task`, `fennec_send_message`, `fennec_search_knowledge`
- **Batch-capable** — `fennec_create_task` and `fennec_update_task` accept single items or arrays, enabling efficient sprint planning in one call
- **No MCP resources** — context compiler handles pre-flight knowledge injection; no `fennec://` URIs needed
- **No `get_skills`** — skills are pre-loaded into the agent's system prompt by the context compiler; MCP provides HOW (tools), skills teach WHEN (playbook)
- **No `create_sprint`** — sprints emerge naturally from tasks with sprint fields
- **No `report_bug`** — just `fennec_create_task` with `type: "bug"`
- **Stdio transport** — MCP server communicates over stdin/stdout with the host agent process
- **Auth via `FENNEC_TOKEN`** — single env var for both sandbox (daemon token) and local (CLI token) modes
- **Bundles to single `.mjs`** — esbuild produces `/opt/fennec/mcp-server.mjs` for sandbox deployment, mirroring the daemon's bundling approach
- **Harness-agnostic** — daemon writes a standard MCP config JSON; any harness that supports `--mcp-config` gets Fennec tools automatically
- **Daemon writes MCP config** — before spawning the agent process, daemon generates the MCP config with pre-scoped env vars (`FENNEC_THREAD_ID`, `FENNEC_PROJECT_ID`, `FENNEC_WORKSPACE_ID`)
