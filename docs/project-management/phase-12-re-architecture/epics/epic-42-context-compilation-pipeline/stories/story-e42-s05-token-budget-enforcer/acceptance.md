# E42-S05 Acceptance Criteria

- [x] Token counting uses a proper tokenizer, not naive character division
- [x] Per-source budget allocation is configurable via `PipelineConfig`
- [x] Elastic allocation allows sources to use unused budget from other sources
- [x] Priority-based truncation drops lowest-value fragments first
- [x] Hard cap is never exceeded — guaranteed by the enforcer
- [x] Budget utilization telemetry is included in `ContextTelemetry`
- [x] Unit tests verify truncation with various budget configurations
- [x] Edge cases handled: empty fragments, single oversized fragment, all sources over budget
