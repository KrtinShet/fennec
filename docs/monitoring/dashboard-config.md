# Monitoring Dashboard Configuration

## Data Source

Fennec exposes a Prometheus-compatible `/api/metrics` endpoint. Configure Prometheus to scrape:

```yaml
scrape_configs:
  - job_name: "fennec-api"
    scrape_interval: 15s
    metrics_path: "/api/metrics"
    static_configs:
      - targets: ["api-host:3001"]
```

## Grafana Dashboard Panels

### Row 1: System Overview

| Panel              | Type  | Metric                                              | Description                          |
| ------------------ | ----- | --------------------------------------------------- | ------------------------------------ |
| Active Sandboxes   | Gauge | `fennec_active_sandboxes`                           | Current running sandboxes            |
| Thread Throughput  | Graph | `rate(fennec_threads_processed_total[5m])`          | Messages processed per minute        |
| Agent Success Rate | Stat  | `fennec_tasks_succeeded / fennec_tasks_total * 100` | Percentage of successful completions |
| API Error Rate     | Stat  | `rate(fennec_api_errors_total[5m])`                 | Errors per second                    |

### Row 2: Performance

| Panel                     | Type  | Metric                                | Description                        |
| ------------------------- | ----- | ------------------------------------- | ---------------------------------- |
| API Latency (p50/p95/p99) | Graph | `fennec_api_request_duration_seconds` | Per-route response times           |
| Task Execution Time       | Graph | `fennec_task_execution_seconds`       | Time from task start to completion |
| DB Query Latency          | Graph | `fennec_db_query_duration_seconds`    | Database query performance         |

### Row 3: Usage

| Panel               | Type  | Metric                                                 | Description                      |
| ------------------- | ----- | ------------------------------------------------------ | -------------------------------- |
| Active Users        | Stat  | `fennec_active_users`                                  | Users with sessions in last hour |
| Threads Created     | Graph | `rate(fennec_threads_created_total[1h])`               | Thread creation rate             |
| Sandbox Utilization | Graph | `fennec_active_sandboxes / fennec_sandbox_limit * 100` | Capacity usage                   |

## Configuration

- Time range selector: Last 1h, 6h, 24h, 7d
- Auto-refresh: 30s for operations, 5m for trends
- Variables: `$workspace` filter for per-workspace views
