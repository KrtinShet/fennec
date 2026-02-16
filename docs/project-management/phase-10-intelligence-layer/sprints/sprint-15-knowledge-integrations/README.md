# Sprint 15 - Knowledge & Integrations

| Field        | Value                                                           |
| ------------ | --------------------------------------------------------------- |
| **Status**   | Not Started                                                     |
| **Duration** | Weeks 7-8                                                       |
| **Phase**    | [Phase 10 - Intelligence Layer & Grand Launch](../../README.md) |

## Sprint Goal

Build the knowledge base foundation for workspace-level document storage, integrate the MCP server with local harness sessions via `fennec launch --mcp`, complete the flow engine with ai_step/cron/approval nodes, and ship the Slack integration.

## Committed Stories

| Story   | Name                                                                                                                      | Epic | Schedule        | Status      |
| ------- | ------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- | ----------- |
| E26-S04 | [Knowledge Base Foundation](../../epics/epic-26-skills-knowledge/stories/E26-S04-knowledge-base/README.md)                | E26  | Week 7, Day 1-3 | Not Started |
| E27-S03 | [Local Harness MCP Integration](../../epics/epic-27-fennec-mcp-server/stories/E27-S03-local-harness-mcp/README.md)        | E27  | Week 7, Day 3-5 | Not Started |
| E28-S02 | [Flow Engine Completion](../../epics/epic-28-flow-engine-integrations/stories/E28-S02-flow-engine-completion/README.md)   | E28  | Week 8, Day 1-3 | Not Started |
| E28-S03 | [Integration Framework & Slack](../../epics/epic-28-flow-engine-integrations/stories/E28-S03-slack-integration/README.md) | E28  | Week 8, Day 3-5 | Not Started |

## Dependencies

- Sprint 14 completed (skills system, MCP server package, sandbox deployment)
- Flow engine foundation from Phase 9
- Fennec CLI with `fennec launch` command (Sprint 13)

## Exit Criteria

- [ ] Documents uploadable to workspace knowledge base (markdown, text)
- [ ] Knowledge base content available to agents via context compiler and MCP search tool
- [ ] `fennec launch --mcp` auto-configures the harness to connect to Fennec MCP server locally
- [ ] Local agent can read/write Fennec state via the same 6 MCP tools used in sandbox
- [ ] Flow engine supports `ai_step` nodes (LLM-powered decisions)
- [ ] Flow engine supports `cron` triggers for scheduled flows
- [ ] Flow engine supports `approval` gates that pause until user confirms
- [ ] Slack integration sends notifications for thread activity and task completion
- [ ] Slack commands can create threads and check status

## Risks & Mitigations

| Risk                                         | Impact | Mitigation                                                              |
| -------------------------------------------- | ------ | ----------------------------------------------------------------------- |
| Knowledge base document parsing complexity   | Medium | Start with plain text/markdown only, defer PDF parsing to future sprint |
| Slack API rate limiting during high activity | Low    | Batch notifications with 1s debounce, queue for delivery                |
| MCP auto-configuration varies by harness     | Medium | Support Claude Code first, add other harness configs iteratively        |
