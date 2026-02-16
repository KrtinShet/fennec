# Sprint 14 - Skills & MCP

| Field        | Value                                                           |
| ------------ | --------------------------------------------------------------- |
| **Status**   | Not Started                                                     |
| **Duration** | Weeks 5-6                                                       |
| **Phase**    | [Phase 10 - Intelligence Layer & Grand Launch](../../README.md) |

## Sprint Goal

Ship the skills system that allows workspaces to define reusable instructions injected into every agent's system prompt via the context compiler. Build the Fennec MCP server package with 6 lean, batch-capable tools and deploy it alongside the daemon in sandboxes so every cloud agent gets project management capabilities.

## Committed Stories

| Story   | Name                                                                                                                   | Epic | Schedule        | Status      |
| ------- | ---------------------------------------------------------------------------------------------------------------------- | ---- | --------------- | ----------- |
| E26-S01 | [Skills Schema & API](../../epics/epic-26-skills-knowledge/stories/E26-S01-skills-schema-api/README.md)                | E26  | Week 5, Day 1-3 | Not Started |
| E26-S02 | [Skills Injection into Agent Prompts](../../epics/epic-26-skills-knowledge/stories/E26-S02-skills-injection/README.md) | E26  | Week 5, Day 3-5 | Not Started |
| E26-S03 | [Skills Management UI](../../epics/epic-26-skills-knowledge/stories/E26-S03-skills-ui/README.md)                       | E26  | Week 6, Day 1-3 | Not Started |
| E27-S01 | [MCP Server Package & Core Tools](../../epics/epic-27-fennec-mcp-server/stories/E27-S01-mcp-server-package/README.md)  | E27  | Week 6, Day 1-3 | Not Started |
| E27-S02 | [Sandbox MCP Deployment](../../epics/epic-27-fennec-mcp-server/stories/E27-S02-sandbox-mcp-deployment/README.md)       | E27  | Week 6, Day 3-5 | Not Started |

## Dependencies

- Sprint 12-13 completed (context compiler, dynamic system prompts, task cascade)
- Daemon system prompt pipeline operational
- Workspace settings API (from Sprint 12)

## Exit Criteria

- [ ] Skills CRUD API works (create, read, update, delete, reorder)
- [ ] Skills are scoped per workspace with optional project override
- [ ] Skills inject into agent system prompts via the context compiler
- [ ] Skills management UI in workspace settings with editor and preview
- [ ] MCP server package has exactly 6 tools: get_context, list_tasks, create_task, update_task, send_message, search_knowledge
- [ ] create_task and update_task support batch operations (accept arrays)
- [ ] MCP server bundles to single .mjs file via esbuild
- [ ] MCP server binary deployed alongside daemon in sandbox containers
- [ ] Daemon auto-writes MCP config before spawning agent harnesses
- [ ] Cloud agents can call Fennec MCP tools during execution

## Risks & Mitigations

| Risk                                            | Impact | Mitigation                                                         |
| ----------------------------------------------- | ------ | ------------------------------------------------------------------ |
| Skills injection bloating agent context window  | Medium | Token budget manager from E24-S01 enforces configurable limits     |
| MCP server adding latency to agent startup      | Low    | MCP server is lightweight stdio process; starts in < 1s            |
| Sandbox container size increase from MCP binary | Low    | Single .mjs bundle is < 500KB; negligible compared to node_modules |
