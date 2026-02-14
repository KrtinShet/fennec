# E21-S02: Tasks

## T1: Create user_credits and user_credit_balance tables

- [ ] Create `user_credits` table with columns: `id`, `userId`, `amount`, `type` (signup_bonus, purchase, auto_reload, deduction), `description`, `taskId` (nullable), `createdAt`
- [ ] Create `user_credit_balance` table with columns: `userId`, `balance`, `updatedAt`
- [ ] Add database indexes for efficient balance lookups
- [ ] Create Drizzle migration for new tables
- [ ] Add relations to existing user schema

## T2: Implement credit grants: signup bonus, Stripe top-up, auto-reload

- [ ] Create `creditService.grantSignupBonus(userId)` -- grant initial credits on account creation
- [ ] Create `creditService.purchaseCredits(userId, amount)` -- Stripe checkout for credit packages
- [ ] Create credit package options (e.g., 100 credits/$10, 500 credits/$40, 1000 credits/$70)
- [ ] Create `creditService.autoReload(userId)` -- triggered when balance falls below threshold
- [ ] Record all grants in `user_credits` table with appropriate type
- [ ] Update `user_credit_balance` atomically on each grant

## T3: Implement credit deduction on agent execution (based on token usage)

- [ ] Create `creditService.deductCredits(userId, taskId, tokenCount)` -- called after agent execution
- [ ] Define credit-to-token conversion rate (e.g., 1 credit = 1000 tokens)
- [ ] Hook deduction into daemon completion callback or API task completion handler
- [ ] Reject execution if insufficient credits (return error to user)
- [ ] Record deductions in `user_credits` table with `taskId` reference
- [ ] Update `user_credit_balance` atomically on each deduction

## T4: Create credit balance display and purchase flow

- [ ] Create `useGetCreditBalance` and `usePurchaseCredits` hooks
- [ ] Create `GET /api/credits/balance` route returning current balance
- [ ] Create `POST /api/credits/purchase` route initiating Stripe checkout for credits
- [ ] Build credit balance card in settings showing current balance and recent transactions
- [ ] Build credit purchase modal with package options
- [ ] Show credit cost estimate before task execution

## T5: Implement low-balance warnings and auto-reload option

- [ ] Create low-balance threshold setting (configurable per user, default 10 credits)
- [ ] Trigger in-app notification when balance drops below threshold
- [ ] Create auto-reload toggle in settings (enable/disable)
- [ ] Configure auto-reload amount and payment method
- [ ] Show warning banner in thread view when credits are low
- [ ] Block task execution with clear message when credits are zero
