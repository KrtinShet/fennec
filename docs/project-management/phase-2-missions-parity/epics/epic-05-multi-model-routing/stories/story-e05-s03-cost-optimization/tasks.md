# E05-S03 Task Breakdown

## T1. Per-Role Cost Tracking

- [x] Add `role` field to cost_events table (orchestrator|worker|validator|researcher)
- [x] Record role when logging cost events during execution
- [x] `GET /api/costs/breakdown` now supports `?groupBy=role`
- [x] Per-mission cost breakdown by role

## T2. Cost Projection

- [x] Factory.ai heuristic: `total_runs ~= #features + 2 * #milestones`
- [x] Estimate cost per role based on average tokens per role from history
- [x] Show projection when user reviews decomposition plan (before approval)
- [x] Display in PlanReview component: "Estimated cost: $X.XX (N tokens)"

## T3. Budget Alerts

- [x] Add `budgetLimit` to mission config (optional, in dollars)
- [x] During execution: check cumulative cost against budget
- [x] At 80% of budget: emit `mission.budget.warning` → desktop notification
- [x] At 100% of budget: pause mission, emit `mission.budget.exceeded`
- [x] User can increase budget and resume, or cancel

## T4. Cost Dashboard Enhancement

- [x] Add role breakdown chart to existing cost dashboard
- [x] Show: cost per model, cost per role, cost per mission
- [x] Compare: "what this would cost with all-Opus" vs actual multi-model cost
- [x] Savings percentage display

## T5. Tests

- [x] Unit tests for cost projection calculation
- [x] Unit tests for budget threshold detection
- [x] Integration test: mission with budget → warning at 80% → pause at 100%

---

Total Estimate: 2 days
