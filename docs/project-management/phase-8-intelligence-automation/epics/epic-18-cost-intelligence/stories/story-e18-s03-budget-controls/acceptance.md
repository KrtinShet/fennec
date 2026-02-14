# E18-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Budget limits are enforced

- [ ] Setting a daily budget of $10 blocks new thread execution once $10 is spent in a day
- [ ] Setting a weekly budget blocks execution when the weekly limit is reached
- [ ] Setting a monthly budget blocks execution when the monthly limit is reached
- [ ] Clear error message is shown to the user when budget is exceeded

### AC2: Warnings fire at thresholds

- [ ] At 80% daily budget utilization, workspace admins receive an in-app notification
- [ ] At 80% weekly and monthly utilization, similar notifications are sent
- [ ] Duplicate warnings are not sent for the same period
- [ ] Warning notifications include current spend and remaining budget

### AC3: Auto-downgrade works

- [ ] With auto-downgrade enabled, model switches from Opus to Sonnet at 80% utilization
- [ ] Model switches from Sonnet to Haiku at 90% utilization
- [ ] Thread shows a message explaining the model downgrade
- [ ] Per-thread model override bypasses auto-downgrade
- [ ] With auto-downgrade disabled, requested model is always used

### AC4: Dashboard shows budget utilization

- [ ] Progress bars show correct utilization for daily, weekly, and monthly budgets
- [ ] Color coding correctly reflects utilization level
- [ ] Actual spend and limit amounts are displayed accurately
- [ ] Utilization updates in real-time as cost events arrive
