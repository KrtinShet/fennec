# E45 - First-Class Observability

Add structured tracing, metrics, and cost attribution to every execution path. Every agent turn produces a trace with spans for context compilation, tool calls, and token usage. Costs are attributed to workspace/project/thread with USD estimates. The system becomes introspectable — operators can diagnose latency, track spend, and identify failing agent patterns from a single dashboard.

## Priority

MEDIUM — Essential for production operation and cost management. Without observability, operators cannot diagnose execution failures, attribute costs, or monitor system health. Blocks self-hosting at scale.

## Dependencies

- E47 (Agent-Agnostic Protocol) — traces wrap the agent execution interface
- E42 (Context Compilation Pipeline) — context compilation stages produce spans
- E41 (Domain Service Split) — metrics endpoints live in domain service modules

## Sprint Coverage

- Sprint 23

## Stories

| Story ID | Story                                                                            | Sprint    | Planned Window  | Status      |
| -------- | -------------------------------------------------------------------------------- | --------- | --------------- | ----------- |
| E45-S01  | [OpenTelemetry Setup](./stories/story-e45-s01-opentelemetry-setup/README.md)     | Sprint 23 | Week 46 Day 1-2 | Done        |
| E45-S02  | [Execution Trace Model](./stories/story-e45-s02-execution-trace-model/README.md) | Sprint 23 | Week 46 Day 2-3 | Done        |
| E45-S03  | [Agent Turn Tracing](./stories/story-e45-s03-agent-turn-tracing/README.md)       | Sprint 23 | Week 46 Day 3-4 | Done        |
| E45-S04  | [Tool Call Spans](./stories/story-e45-s04-tool-call-spans/README.md)             | Sprint 23 | Week 47 Day 1-2 | Done        |
| E45-S05  | [Cost Attribution](./stories/story-e45-s05-cost-attribution/README.md)           | Sprint 23 | Week 47 Day 2-3 | Done        |
| E45-S06  | [Metrics Dashboard](./stories/story-e45-s06-metrics-dashboard/README.md)         | Sprint 23 | Week 47 Day 3-4 | Done        |
| E45-S07  | [Cost Reporting API](./stories/story-e45-s07-cost-reporting-api/README.md)       | Sprint 23 | Week 47 Day 4-5 | Not Started |

## Progress Snapshot

- [x] E45-S01 OpenTelemetry Setup
- [x] E45-S02 Execution Trace Model
- [x] E45-S03 Agent Turn Tracing
- [x] E45-S04 Tool Call Spans
- [x] E45-S05 Cost Attribution
- [x] E45-S06 Metrics Dashboard
- [ ] E45-S07 Cost Reporting API

## Story Folder

- [Story Index](./stories/README.md)
