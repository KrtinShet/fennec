# E21-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Credits are granted correctly

- [ ] New users receive signup bonus credits automatically
- [ ] Users can purchase credit packages via Stripe checkout
- [ ] Auto-reload triggers when balance drops below configured threshold
- [ ] All credit transactions are recorded with type and description

### AC2: Credits deduct on agent execution

- [ ] Agent execution deducts credits based on token usage
- [ ] Deductions reference the specific task that consumed them
- [ ] Insufficient credits prevent task execution with a clear error message
- [ ] Credit balance updates atomically (no race conditions)

### AC3: Credit balance UI is accurate and functional

- [ ] Balance card displays current credit count
- [ ] Recent transactions list shows grants and deductions
- [ ] Purchase flow opens Stripe checkout and credits appear after payment
- [ ] Cost estimate shown before task execution

### AC4: Low-balance alerts work

- [ ] In-app notification fires when balance drops below threshold
- [ ] Warning banner appears in thread view at low balance
- [ ] Auto-reload purchases credits automatically when enabled
- [ ] Zero-balance state blocks execution with actionable message
