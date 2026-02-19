# E42-S05 Task Breakdown

## T1. Implement accurate token counting

- [x] Create `apps/api/src/services/context-pipeline/token-budget-enforcer.ts`
- [x] Integrate a proper tokenizer (tiktoken or equivalent) for accurate counts
- [x] Add a fast estimation path for bulk operations (calibrated against exact counts)
- [x] Cache token counts on fragments to avoid re-counting

## T2. Implement per-source budget allocation

- [x] Read budget ratios from `PipelineConfig` (e.g., thread: 40%, codebase: 30%, workspace: 15%, task: 15%)
- [x] Calculate absolute token limits from ratios and the model's context window
- [x] Allow per-source overflow when other sources underuse their budget (elastic allocation)
- [x] Enforce a minimum allocation per source to prevent starvation

## T3. Implement priority-based truncation

- [x] Sort all fragments by `relevanceScore` descending within each source
- [x] When a source exceeds its budget, drop lowest-scored fragments first
- [x] For partially-fitting fragments, apply tail truncation at logical boundaries
- [x] Support configurable truncation strategy per `PipelineConfig`

## T4. Implement hard cap enforcement

- [x] After per-source truncation, verify total tokens against hard cap
- [x] If still over, apply cross-source truncation (drop lowest-scored fragments globally)
- [x] Guarantee the final output never exceeds the hard cap
- [x] Emit a warning event when hard cap truncation removes high-priority content

## T5. Add budget utilization telemetry

- [x] Track per-source token usage vs. allocation
- [x] Track waste (unused budget) and overflow (truncated content)
- [x] Include budget telemetry in `ContextTelemetry` output
- [x] Write unit tests for all truncation and budget scenarios

---

Total Estimate: 8 hours
