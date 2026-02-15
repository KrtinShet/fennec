# E21-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Credits are granted correctly

- [x] New users receive signup bonus credits automatically
- [x] Users can purchase credit packages via Stripe checkout
- [x] Auto-reload triggers when balance drops below configured threshold
- [x] All credit transactions are recorded with type and description

### AC2: Credits deduct on agent execution

- [x] Agent execution deducts credits based on token usage
- [x] Deductions reference the specific task that consumed them
- [x] Insufficient credits prevent task execution with a clear error message
- [x] Credit balance updates atomically (no race conditions)

### AC3: Credit balance UI is accurate and functional

- [x] Balance card displays current credit count
- [x] Recent transactions list shows grants and deductions
- [x] Purchase flow opens Stripe checkout and credits appear after payment
- [x] Cost estimate shown before task execution

### AC4: Low-balance alerts work

- [x] In-app notification fires when balance drops below threshold
- [x] Warning banner appears in thread view at low balance
- [x] Auto-reload purchases credits automatically when enabled
- [x] Zero-balance state blocks execution with actionable message
