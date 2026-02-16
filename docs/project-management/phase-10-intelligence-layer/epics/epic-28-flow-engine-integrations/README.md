# E28: Flow Engine & External Integrations

## Overview

Complete the partially-built flow engine (ai_step, cron, approval gates), persist workspace settings to the backend, add Slack integration, and bridge GitHub webhook events to flow triggers.

## Priority

MEDIUM — Settings persistence is a dependency for other epics; flow engine and integrations are valuable but not blocking.

## Dependencies

- Phase 9 flow engine foundation (flow tables, basic node types, flow UI)
- GitHub webhook handler (webhook verification, event processing)

## Stories

| ID      | Story                                                                            | Estimate       | Status      |
| ------- | -------------------------------------------------------------------------------- | -------------- | ----------- |
| E28-S01 | [Settings Backend Persistence](./stories/E28-S01-settings-persistence/README.md) | Week 2 Day 3-5 | Not Started |
| E28-S02 | [Flow Engine Completion](./stories/E28-S02-flow-engine-completion/README.md)     | Week 8 Day 1-3 | Not Started |
| E28-S03 | [Integration Framework & Slack](./stories/E28-S03-slack-integration/README.md)   | Week 8 Day 3-5 | Not Started |
| E28-S04 | [Webhook Flow Bridge](./stories/E28-S04-webhook-flow-bridge/README.md)           | Week 9 Day 1-2 | Not Started |

## Sprint Coverage

- SPR-12 (Intelligence Foundation): E28-S01
- SPR-15 (Knowledge & Integrations): E28-S02, E28-S03
- SPR-16 (Personas, Templates & Launch): E28-S04

## Technical Notes

- Flow engine has 7 node types but `ai_step` falls through to "Unknown", `approval_gate` doesn't create records, cron doesn't actually fire
- `processDueAutomations()` updates timestamps but doesn't execute — needs actual flow triggering
- Workspace settings are localStorage-only — budget fields exist on workspace table but aren't exposed via API
- GitHub webhook handles PR, comment, check_run events but doesn't trigger flows
- `credential` table exists for generic provider creds but only GitHub is used
- Flow approval schema and UI exist but aren't connected to the engine
