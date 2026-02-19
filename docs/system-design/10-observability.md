# 10. Observability

> Full observability stack: tracing, metrics, dashboards, alerting, and logging.
> Status: **Partially Implemented** (SPR-23 / E45)
> E45-S01 (OpenTelemetry Setup) is complete. Grafana dashboards and alerting rules
> are provisioned at `containers/grafana/`. Full trace propagation across all 3 processes is in progress.

---

## Overview

### Current Implementation (v2)

Diagnosing a slow or failing agent turn requires reading raw database records and log files. There is no unified view of where time is spent, which tools are called, or what a turn costs.

### Phase 12 Evolution (v3)

v3 adds first-class observability through OpenTelemetry: every agent turn produces a structured trace with spans covering sandbox provisioning, context compilation, daemon communication, and tool execution. Metrics are exported to Prometheus. Dashboards in Grafana give operators a live view of system health and cost attribution.

---

## OpenTelemetry Integration Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          Fennec Processes                                │
│                                                                         │
│  API Server          Execution Engine        Daemon Gateway             │
│  ┌──────────┐        ┌──────────────┐       ┌─────────────┐            │
│  │ OTel SDK │        │  OTel SDK    │       │  OTel SDK   │            │
│  │ (Node.js)│        │  (Node.js)   │       │  (Node.js)  │            │
│  └────┬─────┘        └──────┬───────┘       └──────┬──────┘            │
│       │                     │                       │                   │
└───────┼─────────────────────┼───────────────────────┼───────────────────┘
        │                     │                       │
        └─────────────────────┴───────────────────────┘
                              │
                              ▼ OTLP gRPC (port 4317)
                    ┌──────────────────┐
                    │  OTel Collector  │
                    │  (otelcol-contrib)│
                    └────────┬─────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
       ┌──────────┐  ┌──────────────┐  ┌──────────────┐
       │ Jaeger   │  │  Prometheus  │  │  Loki (logs) │
       │ (traces) │  │  (metrics)   │  │              │
       └──────────┘  └──────┬───────┘  └──────────────┘
                            │
                    ┌───────▼──────┐
                    │   Grafana    │
                    │  Dashboards  │
                    └──────────────┘
```

### SDK Setup

New package: `@fennec/telemetry` — OpenTelemetry SDK configuration shared across all Fennec processes.

```typescript
// packages/telemetry/src/index.ts
export function initTelemetry(serviceName: FennecService): void {
  const sdk = new NodeSDK({
    resource: new Resource({
      [ATTR_SERVICE_NAME]: serviceName,
      [ATTR_SERVICE_VERSION]: process.env.FENNEC_VERSION ?? "dev",
      "fennec.environment": process.env.NODE_ENV ?? "development",
    }),
    traceExporter: new OTLPTraceExporter({
      url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "http://localhost:4317",
    }),
    metricReader: new PeriodicExportingMetricReader({
      exporter: new OTLPMetricExporter(),
      exportIntervalMillis: 10_000,
    }),
    instrumentations: [
      new HttpInstrumentation(),
      new PgInstrumentation(), // Auto-instruments all PostgreSQL queries
      new RedisInstrumentation(), // Auto-instruments Redis calls
    ],
  });

  sdk.start();
  process.on("SIGTERM", () => sdk.shutdown());
}

type FennecService =
  | "fennec-api"
  | "fennec-execution-engine"
  | "fennec-daemon-gateway"
  | "fennec-worker";
```

`initTelemetry()` is called at the top of each service's entry point, before any other imports.

---

## Trace Propagation Across 3 Processes + Daemon Gateway

Every agent turn is tracked by a single root trace that spans across all service boundaries.

```
Browser (HTTP request)
    │  POST /api/conversations/:id/dispatch
    │  Headers: (no trace context yet)
    ▼
API Server — starts root span: "conversation.dispatch"
    │  Creates child span: "turn.create"
    │  Injects trace context into pg_notify payload
    │
    │  pg_notify('turn_created', { ..., traceContext: W3C_TraceParent })
    ▼
Execution Engine — extracts trace from pg_notify payload
    │  Continues root trace with child span: "turn.process"
    │    ├── child: "sandbox.provision"
    │    ├── child: "context.compile"
    │    │     ├── child: "context.gather"
    │    │     ├── child: "context.rank"
    │    │     ├── child: "context.compress"
    │    │     └── child: "context.budget"
    │    └── child: "daemon.execute"
    │         Injects trace context into HTTP request headers
    ▼
Daemon Gateway — extracts trace from HTTP headers
    │  Continues with child span: "agent.spawn"
    │    ├── child: "agent.process.launch"
    │    ├── child (per tool call): "agent.tool_call.<toolName>"
    │    └── child: "agent.process.complete"
    │  Each ExecutionEvent → event added to parent span
    ▼
Execution Engine — receives SSE events
    │  Child span: "event.ingest" per event batch
    │  Span ends on turn_complete event
    ▼
Root span ends with: cost, token counts, duration, outcome
```

### Trace Context in pg LISTEN/NOTIFY

Since pg NOTIFY doesn't support HTTP-style headers, trace context is injected into the JSON payload:

```typescript
interface TurnCreatedPayload {
  turnId: string;
  conversationId: string;
  workspaceId: string;
  traceContext: {
    traceparent: string; // W3C Trace Context header value
    tracestate?: string; // Optional state
  };
}

// Extracting on the listener side
function extractTraceContext(payload: TurnCreatedPayload): Context {
  return propagator.extract(ROOT_CONTEXT, {
    traceparent: payload.traceContext.traceparent,
    tracestate: payload.traceContext.tracestate,
  });
}
```

---

## Span Design for Execution Pipeline

### Root Span: `conversation.dispatch`

Created by API Server when user sends a message.

| Attribute                | Value                             |
| ------------------------ | --------------------------------- |
| `fennec.conversation.id` | Conversation ID                   |
| `fennec.workspace.id`    | Workspace ID                      |
| `fennec.project.id`      | Project ID (if set)               |
| `fennec.turn.id`         | Turn ID                           |
| `fennec.agent.type`      | e.g. `claude`                     |
| `fennec.agent.model`     | e.g. `claude-sonnet-4-6`          |
| `http.method`            | `POST`                            |
| `http.route`             | `/api/conversations/:id/dispatch` |

### Span: `sandbox.provision`

Created by Execution Engine during sandbox setup.

| Attribute                    | Value                               |
| ---------------------------- | ----------------------------------- |
| `fennec.sandbox.id`          | Sandbox identifier                  |
| `fennec.sandbox.provider`    | `e2b` / `docker` / `daytona`        |
| `fennec.sandbox.is_new`      | `true` if newly provisioned         |
| `fennec.sandbox.setup_steps` | Comma-separated list of setup steps |

Events on this span:

- `sandbox.booting` — sandbox VM starting
- `sandbox.ready` — sandbox accepting connections
- `sandbox.git_clone` — repo cloned
- `sandbox.daemon_started` — daemon gateway connected

### Span: `context.compile`

Created by Execution Engine, wraps the context compilation pipeline.

| Attribute                        | Value                           |
| -------------------------------- | ------------------------------- |
| `fennec.context.token_count`     | Final token count               |
| `fennec.context.budget`          | Token budget                    |
| `fennec.context.utilization_pct` | Budget utilization percentage   |
| `fennec.context.items_included`  | Count of included context items |
| `fennec.context.items_excluded`  | Count of excluded context items |
| `fennec.context.cache_hit`       | Whether pipeline cache was hit  |

Child spans: `context.gather`, `context.rank`, `context.compress`, `context.format`, `context.budget`

### Span: `agent.tool_call.<toolName>`

Created by Daemon Gateway for each agent tool call.

| Attribute                       | Value                         |
| ------------------------------- | ----------------------------- |
| `fennec.tool.name`              | e.g. `Bash`, `Read`, `Write`  |
| `fennec.tool.use_id`            | Tool use ID from agent output |
| `fennec.tool.is_error`          | Whether tool returned error   |
| `fennec.tool.input_size_bytes`  | Size of tool input            |
| `fennec.tool.output_size_bytes` | Size of tool result           |

### Span: `turn.complete`

Final span on execution completion.

| Attribute                    | Value                           |
| ---------------------------- | ------------------------------- |
| `fennec.turn.outcome`        | `success` / `error` / `stopped` |
| `fennec.turn.input_tokens`   | Input tokens consumed           |
| `fennec.turn.output_tokens`  | Output tokens produced          |
| `fennec.turn.cost_usd`       | Turn cost in USD                |
| `fennec.turn.duration_ms`    | Total turn duration             |
| `fennec.turn.num_tool_calls` | Number of tool calls made       |

---

## Metrics Collection (Prometheus + OTel)

### Service-Level Metrics

Exported by each service, scraped by Prometheus.

```
# API Server
fennec_api_requests_total{method, route, status_code}       Counter
fennec_api_request_duration_ms{method, route}               Histogram
fennec_api_websocket_connections{channel_type}              Gauge
fennec_api_active_users{workspace_id}                       Gauge

# Execution Engine
fennec_turns_total{workspace_id, outcome}                   Counter
fennec_turns_active                                         Gauge
fennec_turn_duration_ms{workspace_id, agent_type}           Histogram
fennec_sandbox_provisions_total{provider, is_new}           Counter
fennec_sandbox_provision_duration_ms{provider}              Histogram

# Daemon Gateway
fennec_agent_processes_active{agent_type}                   Gauge
fennec_tool_calls_total{tool_name, is_error}                Counter
fennec_tool_call_duration_ms{tool_name}                     Histogram
fennec_agent_idle_timeouts_total{agent_type}                Counter

# Worker Process
fennec_tasks_total{workspace_id, status}                    Counter
fennec_tasks_active                                         Gauge
fennec_queue_depth{workspace_id}                            Gauge
```

### Cost and Token Metrics

```
# Token usage
fennec_input_tokens_total{workspace_id, model}              Counter
fennec_output_tokens_total{workspace_id, model}             Counter

# Cost tracking (in USD * 10000 to avoid float precision issues)
fennec_cost_usd_total{workspace_id, project_id, model}      Counter
fennec_budget_utilization_pct{workspace_id, budget_type}    Gauge
```

### Context Pipeline Metrics

```
fennec_context_pipeline_duration_ms{stage, workspace_id}    Histogram
fennec_context_token_count{workspace_id}                    Histogram
fennec_context_budget_utilization_pct{workspace_id}         Histogram
fennec_context_cache_hits_total{workspace_id}               Counter
fennec_context_items_excluded_total{source, workspace_id}   Counter
```

---

## Dashboard Design (Grafana)

### Dashboard 1: Execution Overview

**Panels:**

- Active turns (gauge) — current concurrent turns across all workspaces
- Turn throughput (time series) — turns/minute over last 1h, 24h, 7d
- Turn success rate (stat) — % successful turns over rolling 1h
- Turn duration p50/p95/p99 (time series) — latency distribution
- Sandbox provision duration (histogram heatmap) — where provisioning time goes
- Context pipeline duration breakdown (stacked bar) — time per stage

**Filters:** Workspace, Agent Type, Model, Time Range

### Dashboard 2: Cost Attribution

**Panels:**

- Total cost today / this week / this month (stats)
- Cost by workspace (bar chart) — top 10 workspaces by spend
- Cost by model (pie chart) — Claude vs Gemini vs others
- Token usage trend (time series) — input vs output tokens over time
- Budget utilization by workspace (table) — % of daily/weekly/monthly limits used
- Cost per turn (histogram) — distribution of per-turn costs

### Dashboard 3: Agent Execution Detail

**Panels:**

- Tool call frequency (bar chart) — most-called tools across all agents
- Tool call error rate (time series) — per tool
- Tool call duration p95 (bar chart) — slowest tools
- Agent idle timeout rate (time series) — agent processes killed for inactivity
- Context budget utilization distribution (histogram) — how full context windows are

### Dashboard 4: System Health

**Panels:**

- API server request rate (time series) — req/s by route
- API server error rate (time series) — 4xx and 5xx rates
- WebSocket connections (gauge) — active connections by type
- PostgreSQL query duration (histogram) — slowest queries
- Redis latency (time series) — cache operation latency
- Queue depth by workspace (time series) — pending tasks

---

## Alert Rules and Escalation

### Critical Alerts (PagerDuty / on-call)

| Alert                             | Condition                                       | Recovery        |
| --------------------------------- | ----------------------------------------------- | --------------- |
| `TurnProcessorStuck`              | No turns completed in 5 minutes while queue > 0 | Auto-restart EE |
| `SandboxProvisionFailureSpike`    | >20% sandbox provision failures in 5-min window | Investigate E2B |
| `APIServerHighErrorRate`          | >5% HTTP 5xx rate for 2 minutes                 | Investigate API |
| `DatabaseConnectionPoolExhausted` | pg pool at max capacity for 1 minute            | Scale DB        |

### Warning Alerts (Slack #fennec-ops)

| Alert                          | Condition                                       |
| ------------------------------ | ----------------------------------------------- |
| `HighTurnLatencyP95`           | p95 turn duration > 5 minutes for 10 minutes    |
| `ContextBudgetFrequentlyMaxed` | >50% of turns using >95% context budget         |
| `WorkspaceBudgetWarning`       | Any workspace at >80% of daily budget limit     |
| `QueueDepthGrowing`            | Queue depth increasing monotonically for 10 min |
| `DaemonIdleTimeoutSpike`       | >10 idle timeouts per hour                      |
| `AgentToolErrorRateHigh`       | Any tool at >20% error rate                     |

### Info Alerts (Slack #fennec-metrics, no action needed)

| Alert                        | Condition                                       |
| ---------------------------- | ----------------------------------------------- |
| `NewWorkspaceHighUsage`      | New workspace (< 7 days old) spending > $10/day |
| `ModelCostAnomaly`           | Model cost deviates >50% from 7-day average     |
| `ContextCacheHitRateDropped` | Context cache hit rate < 50% for 30 minutes     |

### Alert Escalation Policy

```
Warning → Slack notification (no wake)
Critical → PagerDuty primary on-call
Critical unacknowledged 15min → PagerDuty secondary on-call
Critical unacknowledged 30min → Manager + Engineering lead
```

---

## Trace Sampling

Full tracing of every request is expensive at scale. v3 uses a tiered sampling strategy:

| Scenario                          | Sample Rate | Rationale                          |
| --------------------------------- | ----------- | ---------------------------------- |
| Error traces                      | 100%        | Always capture failures            |
| High-cost turns (> $0.50)         | 100%        | Capture expensive executions       |
| Slow turns (p99+ duration)        | 100%        | Capture latency outliers           |
| Normal successful turns           | 10%         | Statistical representation         |
| Health check endpoints            | 0%          | Not useful                         |
| Internal process-to-process calls | 1%          | Reduce noise from internal traffic |

Sampling decisions are made at the root span in the API Server and propagated through all downstream processes via the `tracestate` header.

---

## Logging Strategy

All three processes use the same structured JSON log format for aggregation:

```json
{
  "level": "info",
  "process": "api-server|execution-engine|worker",
  "traceId": "uuid",
  "timestamp": "2026-02-19T12:00:00.000Z",
  "message": "Task queued",
  "data": { "taskId": "uuid", "workspaceId": "uuid" }
}
```

The `process` field identifies the source. The `traceId` propagates across process boundaries via pg NOTIFY payloads, enabling end-to-end request tracing.

### Trace ID Propagation in Logs

1. API Server generates a `traceId` on incoming user requests.
2. When the API Server sends a pg NOTIFY, it includes the `traceId` in the payload.
3. The Execution Engine and Worker extract the `traceId` and include it in all subsequent log entries and downstream NOTIFY payloads.

All inter-service calls include a trace ID for correlation:

- **HTTP**: `X-Trace-Id` header
- **pg NOTIFY**: `traceId` field in the JSON payload
- **Structured logs**: `traceId` field in all JSON log lines

The trace ID is generated at the API server ingress (if not already present in the incoming request) and propagated through all downstream calls.

---

## Local Development Observability

For local development (no Grafana/Jaeger cluster), a lightweight setup using Docker Compose:

```yaml
# docker-compose.dev.yml (addition to main docker-compose.yml)
services:
  jaeger:
    image: jaegertracing/all-in-one:1.53
    ports:
      - "16686:16686" # Jaeger UI
      - "4317:4317" # OTLP gRPC receiver

  prometheus:
    image: prom/prometheus:v2.49
    ports:
      - "9090:9090" # Prometheus UI
    volumes:
      - ./infra/prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana:10.3
    ports:
      - "3333:3000" # Grafana UI (port 3333 to avoid conflict)
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=fennec
```

Environment variables for local OTel:

```bash
# .env.local additions
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
OTEL_SERVICE_NAME=fennec-api           # Per-service
OTEL_TRACES_SAMPLER=always_on          # Always sample locally
```

Developers can visit `http://localhost:16686` (Jaeger) to inspect traces from their local dev session.
