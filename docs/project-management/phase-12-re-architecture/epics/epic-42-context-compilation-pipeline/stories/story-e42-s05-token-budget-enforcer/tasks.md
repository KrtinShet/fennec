# E42-S05 Task Breakdown

## T1. Implement accurate token counting

- [ ] Create `apps/api/src/services/context-pipeline/token-budget-enforcer.ts`
- [ ] Integrate a proper tokenizer (tiktoken or equivalent) for accurate counts
- [ ] Add a fast estimation path for bulk operations (calibrated against exact counts)
- [ ] Cache token counts on fragments to avoid re-counting

## T2. Implement per-source budget allocation

- [ ] Read budget ratios from `PipelineConfig` (e.g., thread: 40%, codebase: 30%, workspace: 15%, task: 15%)
- [ ] Calculate absolute token limits from ratios and the model's context window
- [ ] Allow per-source overflow when other sources underuse their budget (elastic allocation)
- [ ] Enforce a minimum allocation per source to prevent starvation

## T3. Implement priority-based truncation

- [ ] Sort all fragments by `relevanceScore` descending within each source
- [ ] When a source exceeds its budget, drop lowest-scored fragments first
- [ ] For partially-fitting fragments, apply tail truncation at logical boundaries
- [ ] Support configurable truncation strategy per `PipelineConfig`

## T4. Implement hard cap enforcement

- [ ] After per-source truncation, verify total tokens against hard cap
- [ ] If still over, apply cross-source truncation (drop lowest-scored fragments globally)
- [ ] Guarantee the final output never exceeds the hard cap
- [ ] Emit a warning event when hard cap truncation removes high-priority content

## T5. Add budget utilization telemetry

- [ ] Track per-source token usage vs. allocation
- [ ] Track waste (unused budget) and overflow (truncated content)
- [ ] Include budget telemetry in `ContextTelemetry` output
- [ ] Write unit tests for all truncation and budget scenarios

---

Total Estimate: 8 hours
