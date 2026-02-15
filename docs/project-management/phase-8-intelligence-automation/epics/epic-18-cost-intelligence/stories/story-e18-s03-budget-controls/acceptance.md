# E18-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Budget limits are enforced

- [x] Setting a daily budget of $10 blocks new thread execution once $10 is spent in a day
- [x] Setting a weekly budget blocks execution when the weekly limit is reached
- [x] Setting a monthly budget blocks execution when the monthly limit is reached
- [x] Clear error message is shown to the user when budget is exceeded

### AC2: Warnings fire at thresholds

- [x] At 80% daily budget utilization, workspace admins receive an in-app notification
- [x] At 80% weekly and monthly utilization, similar notifications are sent
- [x] Duplicate warnings are not sent for the same period
- [x] Warning notifications include current spend and remaining budget

### AC3: Auto-downgrade works

- [x] With auto-downgrade enabled, model switches from Opus to Sonnet at 80% utilization
- [x] Model switches from Sonnet to Haiku at 90% utilization
- [x] Thread shows a message explaining the model downgrade
- [x] Per-thread model override bypasses auto-downgrade
- [x] With auto-downgrade disabled, requested model is always used

### AC4: Dashboard shows budget utilization

- [x] Progress bars show correct utilization for daily, weekly, and monthly budgets
- [x] Color coding correctly reflects utilization level
- [x] Actual spend and limit amounts are displayed accurately
- [x] Utilization updates in real-time as cost events arrive
