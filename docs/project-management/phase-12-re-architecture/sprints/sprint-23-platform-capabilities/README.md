# Sprint 23 - Platform Capabilities

## Status: Planned

## Scope

- Sprint ID: SPR-23
- Duration: Weeks 45-46
- Goal: Harden the platform with unified auth, full observability tracing, complete the agent-agnostic protocol, and begin frontend state simplification.

## Committed Stories

| Story ID | Story                                                                                                                                       | Epic | Planned Window  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- |
| E44-S01  | [Token Schema & Issuance](../../epics/epic-44-unified-auth/stories/story-e44-s01-token-schema-issuance/README.md)                           | E44  | Week 45 Day 1-2 |
| E44-S02  | [JWT Session Migration](../../epics/epic-44-unified-auth/stories/story-e44-s02-jwt-session-migration/README.md)                             | E44  | Week 45 Day 2-3 |
| E44-S03  | [CLI Token Management](../../epics/epic-44-unified-auth/stories/story-e44-s03-cli-token-management/README.md)                               | E44  | Week 45 Day 3-4 |
| E44-S04  | [Workspace Permission Middleware](../../epics/epic-44-unified-auth/stories/story-e44-s04-workspace-permission-middleware/README.md)         | E44  | Week 45 Day 4-5 |
| E44-S05  | [Daemon Token Upgrade](../../epics/epic-44-unified-auth/stories/story-e44-s05-daemon-token-upgrade/README.md)                               | E44  | Week 46 Day 1   |
| E44-S06  | [Token Introspection](../../epics/epic-44-unified-auth/stories/story-e44-s06-token-introspection/README.md)                                 | E44  | Week 46 Day 2   |
| E44-S07  | [Auth Audit Logging](../../epics/epic-44-unified-auth/stories/story-e44-s07-auth-audit-logging/README.md)                                   | E44  | Week 46 Day 2-3 |
| E45-S01  | [OpenTelemetry Setup](../../epics/epic-45-observability/stories/story-e45-s01-opentelemetry-setup/README.md)                                | E45  | Week 45 Day 1-2 |
| E45-S02  | [Execution Trace Model](../../epics/epic-45-observability/stories/story-e45-s02-execution-trace-model/README.md)                            | E45  | Week 45 Day 2-3 |
| E45-S03  | [Agent Turn Tracing](../../epics/epic-45-observability/stories/story-e45-s03-agent-turn-tracing/README.md)                                  | E45  | Week 45 Day 4-5 |
| E45-S04  | [Tool Call Spans](../../epics/epic-45-observability/stories/story-e45-s04-tool-call-spans/README.md)                                        | E45  | Week 46 Day 1-2 |
| E45-S05  | [Cost Attribution](../../epics/epic-45-observability/stories/story-e45-s05-cost-attribution/README.md)                                      | E45  | Week 46 Day 2-3 |
| E45-S06  | [Metrics Dashboard](../../epics/epic-45-observability/stories/story-e45-s06-metrics-dashboard/README.md)                                    | E45  | Week 46 Day 3-4 |
| E45-S07  | [Cost Reporting API](../../epics/epic-45-observability/stories/story-e45-s07-cost-reporting-api/README.md)                                  | E45  | Week 46 Day 4-5 |
| E46-S01  | [State Audit](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s01-state-audit/tasks.md)                                 | E46  | Week 45 Day 1-2 |
| E46-S02  | [Query Key Normalization](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s02-query-key-normalization/tasks.md)         | E46  | Week 45 Day 3-4 |
| E46-S03  | [Thread State Consolidation](../../epics/epic-46-frontend-state-simplification/stories/story-e46-s03-thread-state-consolidation/tasks.md)   | E46  | Week 46 Day 1-3 |
| E47-S03  | [Runtime Registry](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s03-runtime-registry/tasks.md)                             | E47  | Week 45 Day 1-2 |
| E47-S04  | [Protocol Message Normalization](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s04-protocol-message-normalization/tasks.md) | E47  | Week 45 Day 3-5 |
| E47-S05  | [Tool Call Routing](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s05-tool-call-routing/tasks.md)                           | E47  | Week 46 Day 1-3 |
| E47-S06  | [Runtime Health Checks](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s06-runtime-health-checks/tasks.md)                   | E47  | Week 46 Day 3-4 |
| E47-S07  | [OpenAI Agents Adapter Stub](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s07-openai-agents-adapter-stub/tasks.md)         | E47  | Week 46 Day 4-5 |

## Exit Criteria

- [ ] All API routes use unified JWT auth with scoped permissions
- [ ] CLI and daemon authenticate via scoped JWTs (no more X-Daemon-Token)
- [ ] OpenTelemetry traces cover entire execution pipeline
- [ ] Grafana dashboards show execution latency, success rate, cost
- [ ] Alert rules configured for latency and failure thresholds
- [ ] Agent protocol adapters exist for Claude + stub for OpenAI
- [ ] Daemon speaks protocol, not Claude-specific format
- [ ] Frontend state audit complete, query keys normalized
- [ ] Thread state consolidated (no streaming state duplication)

## Detailed Plan

- [Execution Plan](./execution-plan.md)
