# E05-S03 Task Breakdown

## T1. Per-Role Cost Tracking

- [ ] Add `role` field to cost_events table (orchestrator|worker|validator|researcher)
- [ ] Record role when logging cost events during execution
- [ ] `GET /api/costs/breakdown` now supports `?groupBy=role`
- [ ] Per-mission cost breakdown by role

## T2. Cost Projection

- [ ] Factory.ai heuristic: `total_runs ~= #features + 2 * #milestones`
- [ ] Estimate cost per role based on average tokens per role from history
- [ ] Show projection when user reviews decomposition plan (before approval)
- [ ] Display in PlanReview component: "Estimated cost: $X.XX (N tokens)"

## T3. Budget Alerts

- [ ] Add `budgetLimit` to mission config (optional, in dollars)
- [ ] During execution: check cumulative cost against budget
- [ ] At 80% of budget: emit `mission.budget.warning` → desktop notification
- [ ] At 100% of budget: pause mission, emit `mission.budget.exceeded`
- [ ] User can increase budget and resume, or cancel

## T4. Cost Dashboard Enhancement

- [ ] Add role breakdown chart to existing cost dashboard
- [ ] Show: cost per model, cost per role, cost per mission
- [ ] Compare: "what this would cost with all-Opus" vs actual multi-model cost
- [ ] Savings percentage display

## T5. Tests

- [ ] Unit tests for cost projection calculation
- [ ] Unit tests for budget threshold detection
- [ ] Integration test: mission with budget → warning at 80% → pause at 100%

---

Total Estimate: 2 days
