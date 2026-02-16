# Sprint 16 - Personas, Templates & Launch

| Field        | Value                                                           |
| ------------ | --------------------------------------------------------------- |
| **Status**   | Done                                                            |
| **Duration** | Weeks 9-10                                                      |
| **Phase**    | [Phase 10 - Intelligence Layer & Grand Launch](../../README.md) |

## Sprint Goal

Ship agent personas for customizable agent behavior, workspace templates for quick onboarding, webhook-to-flow bridge for external event-driven automation, comprehensive E2E testing, and polished onboarding experience for grand launch.

## Committed Stories

| Story   | Name                                                                                                              | Epic | Schedule         | Status |
| ------- | ----------------------------------------------------------------------------------------------------------------- | ---- | ---------------- | ------ |
| E28-S04 | [Webhook Flow Bridge](../../epics/epic-28-flow-engine-integrations/stories/E28-S04-webhook-flow-bridge/README.md) | E28  | Week 9, Day 1-2  | Done   |
| E29-S01 | [Agent Personas](../../epics/epic-29-personas-templates/stories/E29-S01-agent-personas/README.md)                 | E29  | Week 9, Day 2-4  | Done   |
| E29-S02 | [Workspace Templates](../../epics/epic-29-personas-templates/stories/E29-S02-workspace-templates/README.md)       | E29  | Week 9, Day 4-5  | Done   |
| E30-S01 | [E2E Testing Suite](../../epics/epic-30-launch-readiness/stories/E30-S01-e2e-testing/README.md)                   | E30  | Week 10, Day 1-3 | Done   |
| E30-S02 | [Onboarding & Documentation](../../epics/epic-30-launch-readiness/stories/E30-S02-onboarding-docs/README.md)      | E30  | Week 10, Day 3-5 | Done   |

## Dependencies

- Sprints 12-15 completed (all intelligence features, skills, MCP, flows, integrations)
- Existing E2E test infrastructure (Playwright)
- Workspace creation flow from Phase 2

## Exit Criteria

- [x] GitHub webhook events trigger flows via webhook-to-flow bridge
- [x] Agent personas configurable per workspace with custom name, avatar, behavior instructions
- [x] Personas inject into agent system prompts alongside skills
- [x] Workspace templates seed new workspaces with pre-configured projects, skills, personas, and flows
- [x] At least 3 built-in templates (Solo Developer, Team Project, Open Source)
- [x] E2E test suite covers all critical user journeys (20+ test cases)
- [x] All E2E tests pass in CI
- [x] Onboarding wizard guides new users through workspace setup
- [x] Documentation covers all Phase 10 features

## Risks & Mitigations

| Risk                                          | Impact | Mitigation                                                                            |
| --------------------------------------------- | ------ | ------------------------------------------------------------------------------------- |
| E2E test flakiness from async agent execution | High   | Use polling with generous timeouts, mock agent execution for deterministic tests      |
| Workspace template maintenance burden         | Low    | Templates are versioned JSON, auto-tested for validity                                |
| Onboarding scope creep                        | Medium | MVP onboarding: workspace name, template selection, first thread. Iterate post-launch |
