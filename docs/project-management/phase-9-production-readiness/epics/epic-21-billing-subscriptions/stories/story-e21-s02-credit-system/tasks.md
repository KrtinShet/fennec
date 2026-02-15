# E21-S02: Tasks

## T1: Create user_credits and user_credit_balance tables

- [x] Create `user_credit` table with columns: `id`, `userId`, `amount`, `type`, `description`, `taskId`, `createdAt`
- [x] Create `user_credit_balance` table with columns: `userId`, `balance`, `autoReloadEnabled`, `autoReloadThreshold`, `autoReloadAmount`, `updatedAt`
- [x] Add database indexes for efficient balance lookups
- [x] Schema in `packages/db/src/schema/billing.ts` with `creditTypeEnum`

## T2: Implement credit grants: signup bonus, Stripe top-up, auto-reload

- [x] Create `grantCredits()` service function with atomic balance upsert
- [x] Supports types: `signup_bonus`, `purchase`, `auto_reload`, `refund`
- [x] Credit package options: 100/$10, 500/$40, 1000/$70 defined in `CREDIT_PACKAGES`
- [x] Stripe webhook handles credit purchase completion via `checkout.session.completed`
- [x] Updates `user_credit_balance` atomically via `ON CONFLICT DO UPDATE`

## T3: Implement credit deduction on agent execution (based on token usage)

- [x] Create `deductCredits()` service function with balance check
- [x] Credit-to-token conversion: 1 credit = 1000 tokens (`TOKENS_PER_CREDIT`)
- [x] Throws error if insufficient credits
- [x] Records deductions in `user_credit` table with negative amount and `taskId`
- [x] Updates `user_credit_balance` atomically

## T4: Create credit balance display and purchase flow

- [x] Create `useGetCreditBalance` hook returning balance + recent transactions
- [x] Create `usePurchaseCredits` hook initiating Stripe checkout for credits
- [x] Create `GET /api/credits/balance` route
- [x] Create `POST /api/credits/purchase` route

## T5: Implement low-balance warnings and auto-reload option

- [x] Create `updateAutoReloadSettings()` service with configurable threshold/amount
- [x] Create `useUpdateAutoReload` hook in `apps/web/src/api/billing.ts`
- [x] Create `PUT /api/credits/auto-reload` route
- [x] Default threshold: 10 credits, default reload amount: 100 credits
