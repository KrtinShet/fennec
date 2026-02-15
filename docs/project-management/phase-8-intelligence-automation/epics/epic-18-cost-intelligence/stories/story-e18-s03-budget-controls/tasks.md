# E18-S03: Tasks

## T1: Add budget settings to workspace: daily/weekly/monthly limits

- [x] Add budget fields to workspace schema: `budgetDailyUsd`, `budgetWeeklyUsd`, `budgetMonthlyUsd`
- [x] Add `budgetAutoDowngrade` boolean field (enables model auto-downgrade)
- [x] Create migration for the new fields
- [x] Create budget settings UI in workspace settings page
- [x] Add form validation (limits must be positive numbers, weekly >= daily, monthly >= weekly)

## T2: Implement soft warning (email/notification at 80% budget)

- [x] Create `apps/api/src/services/budget.ts` with budget check functions
- [x] `checkBudgetUtilization(workspaceId)` returns current utilization percentage for each period
- [x] At 80% utilization, trigger an in-app notification to workspace admins
- [x] Optionally send an email notification (if email service is configured)
- [x] Prevent duplicate warnings (track whether warning was already sent for this period)

## T3: Implement hard stop (block new thread execution at 100%)

- [x] Before dispatching a thread for execution, check budget utilization
- [x] If any budget limit is at 100% or above, reject the dispatch with a clear error message
- [x] Show a budget-exceeded banner on the thread creation UI
- [x] Allow workspace admins to override the hard stop temporarily
- [x] Log all budget-exceeded rejections for audit

## T4: Implement model auto-downgrade option (Opus -> Sonnet -> Haiku when budget tight)

- [x] When `budgetAutoDowngrade` is enabled, check remaining budget before each execution
- [x] At 60% utilization: continue with requested model
- [x] At 80% utilization: downgrade to Sonnet if Opus was requested
- [x] At 90% utilization: downgrade to Haiku
- [x] Inform the user in the thread that a model downgrade occurred and why
- [x] Allow per-thread override to force a specific model despite budget pressure

## T5: Show budget utilization on dashboard

- [x] Create `budget-utilization.tsx` component showing daily/weekly/monthly progress bars
- [x] Color-code progress bars: green (0-60%), yellow (60-80%), orange (80-90%), red (90-100%)
- [x] Show actual spend vs limit (e.g., "$45.00 / $100.00 daily")
- [x] Add budget utilization card to the workspace dashboard
- [x] Update utilization in real-time as cost events arrive
