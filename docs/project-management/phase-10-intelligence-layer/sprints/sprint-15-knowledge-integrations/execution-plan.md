# Sprint 15 - Execution Plan

## Week 7: Knowledge Base & Local MCP

### Day 1-3: Knowledge Base Foundation (E26-S04)

1. **Add knowledge documents table** — `packages/db/src/schema/knowledge.ts` with fields: `id`, `workspaceId`, `title`, `content`, `contentType` (markdown/text), `metadata` (JSON), `tokenCount`, `createdAt`, `updatedAt`
2. **Create knowledge service** — `apps/api/src/services/knowledge.ts` with `uploadDocument`, `listDocuments`, `getDocument`, `deleteDocument`, `searchDocuments` (basic text matching)
3. **Create knowledge API routes** — CRUD endpoints under `/api/workspaces/:workspaceId/knowledge`
4. **Knowledge injection into context compiler** — Extend `context-compiler.ts` to select relevant knowledge docs based on project context and inject summaries into the system prompt (respecting token budget)
5. **Knowledge UI** — Upload page in workspace settings, document list with preview, delete action

### Day 3-5: Local Harness MCP Integration (E27-S03)

6. **MCP config generation for local use** — `apps/cli/src/lib/mcp-config.ts` — Generates temp MCP config JSON at `/tmp/fennec-mcp-<session-id>.json` pointing to `npx @fennec/mcp-server` with user's CLI auth token
7. **Wire --mcp flag into `fennec launch`** — When `--mcp` flag is set, generate config and pass to harness via `--mcp-config` flag
8. **Harness-specific MCP passthrough** — Claude: `--mcp-config <path>`; document support status for other harnesses
9. **Local auth mode in MCP server** — MCP server supports both `FENNEC_TOKEN` (sandbox) and `~/.fennec/config.json` (local CLI) auth sources
10. **Session cleanup** — On SIGINT/SIGTERM/normal exit, delete temp MCP config file

## Week 8: Flow Engine & Slack

### Day 1-3: Flow Engine Completion (E28-S02)

11. **Implement `ai_step` node** — Flow node that invokes an LLM with configurable prompt template and inputs from previous steps. Output feeds into the next node's context
12. **Implement `cron` trigger** — Flow trigger that fires on a cron schedule. Uses node-cron or BullMQ repeatable jobs. Stores last-run timestamp
13. **Implement `approval` gate** — Flow node that pauses execution and creates an approval request (shown in thread UI). Resumes on user approve/reject with the decision as output
14. **Flow execution engine hardening** — Error handling per node, retry logic, timeout per step, flow-level timeout, dead letter for permanently failed flows
15. **Flow monitoring UI updates** — Show active flows with current step highlighted, approval gates with action buttons, cron schedule display

### Day 3-5: Integration Framework & Slack (E28-S03)

16. **Create integration framework** — `apps/api/src/services/integrations/` with base `Integration` interface: `configure()`, `sendNotification()`, `handleWebhook()`, `getStatus()`
17. **Slack integration** — Implement Slack integration using Slack Web API:
    - OAuth install flow for workspace connection
    - Send notifications on: thread activity, task completion, sprint completion, approval requests
    - Slash commands: `/fennec status`, `/fennec thread <id>`, `/fennec approve <id>`
18. **Integration settings UI** — Workspace settings tab for managing integrations: connect/disconnect, configure notification preferences
19. **Slack channel mapping** — Allow mapping Fennec projects to Slack channels for targeted notifications

## Integration & Testing

20. **Knowledge base tests** — Upload, retrieve, search, token budget enforcement, context compiler integration
21. **Local MCP tests** — `fennec launch claude --mcp` generates config, agent can call tools, bidirectional sync works
22. **Flow engine tests** — Test ai_step execution, cron scheduling, approval gate pause/resume
23. **Slack integration tests** — Mock Slack API, verify notification delivery and slash command handling
