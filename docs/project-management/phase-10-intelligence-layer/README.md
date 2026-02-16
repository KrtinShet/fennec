# Phase 10 - Intelligence Layer & Grand Launch

The final phase before Fennec v2's grand launch. Transforms Fennec from a functional agent execution platform into a programmable AI developer with autonomous intelligence, extensible skills, and multi-harness flexibility.

## Goals

- Build a context compiler that assembles rich system prompts from skills, project context, and thread state
- Build `fennec launch <harness>` CLI for local harness sessions with Fennec context
- Create a skills and knowledge system for workspace-level customization
- Ship a Fennec MCP server for bidirectional local-cloud sync
- Complete the flow engine and add external integrations (Slack, webhooks)
- Add agent personas and workspace templates
- Full E2E testing and launch polish

## Success Criteria

- [x] Every agent invocation receives a context-compiled system prompt with workspace skills, project context, and thread state
- [x] All 5 agent adapters accept and forward dynamic system prompts (no hardcoded prompts)
- [x] Task completion triggers dependency cascade, unblocking dependent tasks automatically
- [x] `fennec launch claude` spawns interactive Claude Code with Fennec context
- [x] Skills defined per workspace inject into every agent's system prompt
- [x] Fennec MCP server enables local harness to read/write Fennec state
- [x] Flow engine handles ai_step, approval gates, cron, and event triggers
- [x] At least one external integration (Slack) is functional
- [x] All new features have E2E test coverage

## Epics

| Epic | Name                                                                                      | Stories            | Sprint Coverage          |
| ---- | ----------------------------------------------------------------------------------------- | ------------------ | ------------------------ |
| E24  | [Context Compiler & Intelligence Loop](./epics/epic-24-thread-intelligence/README.md)     | E24-S01 -- E24-S04 | SPR-12 -- SPR-13         |
| E25  | [CLI Harness Launcher](./epics/epic-25-cli-harness-launcher/README.md)                    | E25-S01 -- E25-S03 | SPR-12 -- SPR-13         |
| E26  | [Skills & Knowledge System](./epics/epic-26-skills-knowledge/README.md)                   | E26-S01 -- E26-S04 | SPR-14 -- SPR-15         |
| E27  | [Fennec MCP Server](./epics/epic-27-fennec-mcp-server/README.md)                          | E27-S01 -- E27-S03 | SPR-14 -- SPR-15         |
| E28  | [Flow Engine & External Integrations](./epics/epic-28-flow-engine-integrations/README.md) | E28-S01 -- E28-S04 | SPR-12, SPR-15 -- SPR-16 |
| E29  | [Agent Personas & Workspace Templates](./epics/epic-29-personas-templates/README.md)      | E29-S01 -- E29-S02 | SPR-16                   |
| E30  | [Launch Readiness](./epics/epic-30-launch-readiness/README.md)                            | E30-S01 -- E30-S02 | SPR-16                   |

## Sprint Overview

| Sprint | Name                                                                                    | Duration   | Key Deliverables                                                                          |
| ------ | --------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| SPR-12 | [Intelligence Foundation](./sprints/sprint-12-intelligence-foundation/README.md)        | Weeks 1-2  | Context compiler, dynamic system prompt pipeline, harness detection, settings persistence |
| SPR-13 | [Execution Loop & CLI](./sprints/sprint-13-execution-loop-cli/README.md)                | Weeks 3-4  | Task dependency cascade, sprint lifecycle automation, `fennec launch`, harness alignment  |
| SPR-14 | [Skills & MCP](./sprints/sprint-14-skills-mcp/README.md)                                | Weeks 5-6  | Skills schema + API + UI, MCP server package                                              |
| SPR-15 | [Knowledge & Integrations](./sprints/sprint-15-knowledge-integrations/README.md)        | Weeks 7-8  | Knowledge base, MCP harness integration, flow completion, Slack                           |
| SPR-16 | [Personas, Templates & Launch](./sprints/sprint-16-personas-templates-launch/README.md) | Weeks 9-10 | Agent personas, workspace templates, webhook-flow bridge, E2E testing, onboarding         |
