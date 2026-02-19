# E42-S05 Acceptance Criteria

- [ ] Token counting uses a proper tokenizer, not naive character division
- [ ] Per-source budget allocation is configurable via `PipelineConfig`
- [ ] Elastic allocation allows sources to use unused budget from other sources
- [ ] Priority-based truncation drops lowest-value fragments first
- [ ] Hard cap is never exceeded — guaranteed by the enforcer
- [ ] Budget utilization telemetry is included in `ContextTelemetry`
- [ ] Unit tests verify truncation with various budget configurations
- [ ] Edge cases handled: empty fragments, single oversized fragment, all sources over budget
